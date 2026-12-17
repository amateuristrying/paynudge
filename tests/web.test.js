import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { Store } from "../server/store.js";
import { makeHandler } from "../server/main.js";
const handle = makeHandler(new Store(":memory:"));
async function get(url) {
  const out = { headers: {} };
  await handle(
    { method: "GET", url },
    {
      setHeader(k, v) {
        out.headers[k] = v;
      },
      writeHead(c) {
        out.code = c;
      },
      end(b) {
        out.body = b.toString();
      },
    },
  );
  return out;
}
test("public routes are pre-rendered and use the shared themed asset bundle", async () => {
  for (const [path, copy] of [
    ["/", "Get paid."],
    ["/pricing?ref=test", "$2.50"],
    ["/features", "Organize invoices"],
    ["/privacy", "Privacy policy"],
    ["/terms", "Terms of use"],
    ["/contact", "Submit request"],
    ["/how", "Let PayNudge follow up"],
  ]) {
    const r = await get(path);
    assert.equal(r.code, 200);
    assert.ok(r.body.includes(copy));
    assert.match(r.body, /og:image/);
    assert.ok(r.body.includes("theme.js"));
    assert.ok(r.body.includes("night mode"));
  }
});
test("app routes serve no private data, offline workspace and media cannot leak", async () => {
  for (const path of [
    "/login",
    "/invoices",
    "/clients",
    "/settings",
    "/demo-dashboard",
    "/register",
  ]) {
    const r = await get(path);
    assert.equal(r.code, 200);
    assert.match(r.body, /noindex/);
    assert.doesNotMatch(r.body, /pn-user|INV-10/);
  }
  for (const path of [
    "/PayNudge.html",
    "/PayNudge.apk",
    "/data/pay.db",
    "/.env",
    "/unknown",
  ])
    assert.equal((await get(path)).code, 404);
});
test("theme boots from device settings and respects an explicit choice", () => {
  for (const [pref, saved, want] of [
    [true, null, "dark"],
    [true, "light", "light"],
    [false, "dark", "dark"],
    [false, null, "light"],
  ]) {
    const dataset = {};
    vm.runInNewContext(readFileSync("website/public/theme.js", "utf8"), {
      document: { documentElement: { dataset }, querySelector: () => ({}) },
      localStorage: { getItem: () => saved },
      matchMedia: () => ({ matches: pref }),
    });
    assert.equal(dataset.theme, want);
  }
});
test("standalone contains a valid inline script and embedded artwork", () => {
  const html = readFileSync("dist/PayNudge.html", "utf8");
  assert.ok(html.includes("data:image/webp"));
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 2);
  for (const [, src] of scripts) new vm.Script(src);
});
