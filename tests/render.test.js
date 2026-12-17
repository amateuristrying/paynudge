import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { sample } from "../shared/model.js";
const src =
  readFileSync("website/src/main.jsx", "utf8").split("createRoot(document")[0] +
  "export {App,Dialog,Workspace}";
const bundle = await build({
  stdin: { contents: src, loader: "jsx", resolveDir: process.cwd() + "/website/src" },
  platform: "node",
  format: "esm",
  bundle: true,
  external: ["react", "react-dom/*"],
  loader: { ".css": "empty", ".svg": "text" },
  write: false,
});
mkdirSync(".cache", { recursive: true });
writeFileSync(".cache/render.mjs", bundle.outputFiles[0].text);
global.location = { protocol: "file:", hash: "" };
global.window = {};
const { App, Dialog, Workspace } = await import("../.cache/render.mjs");
const render = (C, props) =>
  renderToStaticMarkup(React.createElement(C, props));
test("landing page and standalone app entry", () => {
  assert.match(render(App), /Without chasing/);
  location.hash = "#register";
  assert.match(render(App), /Start on this device/);
});
const w = sample();
for (const page of [
  "dashboard",
  "invoices",
  "reminders",
  "clients",
  "activity",
  "settings",
]) {
  test("workspace " + page, () => {
    const html = render(Workspace, { page, w });
    assert.ok(html.includes("PayNudge"));
    assert.ok(!html.includes("NaN"));
  });
}
for (const type of [
  "new",
  "detail",
  "mail",
  "client",
  "template",
  "import",
  "edit",
  "profile",
  "reset",
]) {
  test("modal " + type, () => {
    const html = render(Dialog, {
      w,
      m: {
        type,
        i: w.invoices[0],
        s: w.reminders[0],
        c: w.clients[0],
        table: () => null,
      },
    });
    assert.ok(html.includes("dialog"));
  });
}
