import { build } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  copyFileSync,
} from "node:fs";
mkdirSync("dist", { recursive: true });
const mark = read("brand/mark.svg", "utf8");
for (const size of [192, 512, 1024]) {
  const svg = mark
    .replace(
      'width="44" height="44"',
      'width="' + size + '" height="' + size + '"',
    )
    .replace('viewBox="0 0 44 44"', 'viewBox="-9 -9 62 62"')
    .replace(
      "<path",
      '<rect x="-9" y="-9" width="62" height="62" fill="white"/><path',
    );
  await sharp(Buffer.from(svg))
    .png()
    .toFile("dist/icon" + size + ".png");
}
copyFileSync("brand/mark.svg", "dist/mark.svg");
copyFileSync("website/public/social.png", "dist/social.png");
const bundle = await build({
  entryPoints: ["website/src/main.jsx"],
  bundle: true,
  write: false,
  minify: true,
  outdir: "dist",
  loader: { ".svg": "dataurl", ".webp": "dataurl", ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
});
for (const file of bundle.outputFiles) write(file.path, file.contents);
copyFileSync("website/public/theme.js", "dist/theme.js");
copyFileSync("website/public/sky.webp", "dist/sky.webp");
const inlineCSS = read("dist/main.css", "utf8");
write(
  "dist/main.css",
  inlineCSS.replace(
    /url\(["']?data:image\/webp;base64,[A-Za-z0-9+\/=]+["']?\)/g,
    "url(/sky.webp)",
  ),
);
const base =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PayNudge — Get paid. Without chasing.</title><meta name="description" content="Track outstanding invoices and automate polite payment reminders for your freelance or small business."><meta name="theme-color" content="#fbfaff">';
const body = '</head><body><div id="root"></div>';
// Generate crawlable initial markup for every public URL.
mkdirSync(".cache", { recursive: true });
const source =
  read("website/src/main.jsx", "utf8").split("createRoot(document")[0] + "export {App}";
await build({
  stdin: {
    contents: source,
    loader: "jsx",
    resolveDir: process.cwd() + "/website/src",
  },
  platform: "node",
  format: "esm",
  bundle: true,
  external: ["react", "react-dom/*"],
  loader: { ".css": "empty", ".svg": "dataurl" },
  outfile: ".cache/site.mjs",
});
global.window = {};
global.location = { protocol: "https:", pathname: "/", hash: "" };
const { App } = await import("../.cache/site.mjs");
const origin = (process.env.ORIGIN || "").replace(/\/$/, "");
if (origin && !/^https?:\/\/[a-zA-Z0-9.:-]+$/.test(origin))
  throw Error("Invalid ORIGIN");
const routes = {
  home: "Get paid. Without chasing.",
  features: "Invoice tracking and automated reminders",
  how: "How payment reminders work",
  pricing: "Pricing · Free or $2.50 per month",
  faq: "Frequently asked questions",
  privacy: "Privacy policy",
  terms: "Terms of use",
  contact: "Contact PayNudge",
  why: "Why PayNudge?",
};
for (const [route, title] of Object.entries(routes)) {
  const path = route === "home" ? "/" : "/" + route;
  location.pathname = path;
  const markup = renderToStaticMarkup(React.createElement(App)).replace(
    /href="#([a-z-]+)"/g,
    (_, page) => 'href="/' + (page === "home" ? "" : page) + '"',
  );
  const meta =
    '<meta property="og:type" content="website"><meta property="og:title" content="PayNudge — ' +
    title +
    '"><meta name="twitter:card" content="summary_large_image"><meta property="og:image" content="' +
    origin +
    '/social.png">' +
    (origin
      ? '<link rel="canonical" href="' +
        origin +
        path +
        '"><meta property="og:url" content="' +
        origin +
        path +
        '">'
      : "");
  write(
    "dist/" + (route === "home" ? "index" : route) + ".html",
    base.replace("Get paid. Without chasing.", title) +
      meta +
      '<link rel="icon" href="/mark.svg"><link rel="apple-touch-icon" href="/icon192.png"><link rel="manifest" href="/app.webmanifest"><script src="/theme.js"></script><link rel="stylesheet" href="/main.css"></head><body><div id="root">' +
      markup +
      '</div><script src="/main.js"></script></body></html>',
  );
}
write(
  "dist/app.html",
  base +
    '<meta name="robots" content="noindex"><script src="/theme.js"></script><link rel="stylesheet" href="/main.css">' +
    body +
    '<script src="/main.js"></script></body></html>',
);
write(
  "dist/robots.txt",
  "User-agent: *\nDisallow: /api/\n" +
    (origin ? "Sitemap: " + origin + "/sitemap.xml\n" : ""),
);
write(
  "dist/sitemap.xml",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    (origin
      ? Object.keys(routes)
          .map(
            (k) =>
              "<url><loc>" +
              origin +
              (k === "home" ? "/" : "/" + k) +
              "</loc></url>",
          )
          .join("")
      : "") +
    "</urlset>",
);
write(
  "dist/app.webmanifest",
  JSON.stringify({
    name: "PayNudge",
    short_name: "PayNudge",
    display: "standalone",
    start_url: "/login",
    background_color: "#ffffff",
    theme_color: "#fbfaff",
    icons: [192, 512].map((n) => ({
      src: "icon" + n + ".png",
      sizes: n + "x" + n,
      type: "image/png",
    })),
  }),
);
write(
  "dist/PayNudge.html",
  base +
    "<script>" +
    read("website/public/theme.js", "utf8") +
    "</script><style>" +
    inlineCSS +
    "</style>" +
    body +
    "<script>window.PAYNUDGE_LOCAL=true;" +
    read("dist/main.js", "utf8").replaceAll("</script", "<\\/script") +
    "</script></body></html>",
);
