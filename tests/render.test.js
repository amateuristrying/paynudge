import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { sample } from "../shared/model.js";
const src =
  readFileSync("website/src/main.jsx", "utf8").split("createRoot(document")[0] +
  "export {App,Dialog,Workspace,Billing}";
const bundle = await build({
  stdin: {
    contents: src,
    loader: "jsx",
    resolveDir: process.cwd() + "/website/src",
  },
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
const { App, Dialog, Workspace, Billing } =
  await import("../.cache/render.mjs");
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
test("upgrade panel shows truthful checkout, pending confirmation, opt-in and recovery actions", () => {
  const free = { ...w, plan: "Free", billingReady: false, portal: false };
  const panel = (extra = {}, outcome) =>
    render(Billing, { w: { ...free, ...extra }, plan: "year", outcome });
  assert.match(panel(), /Notify me about Pro/);
  assert.doesNotMatch(
    panel({}, "return"),
    /Continue to Stripe|Check again|Pro is active/,
  );
  assert.match(panel({ proInterest: "year" }), /Remove me/);
  const configured = { billingReady: true, portal: true };
  assert.match(panel(configured), /Continue to Stripe/);
  assert.match(panel(configured, "return"), /Check again/);
  assert.doesNotMatch(
    panel(configured, "return"),
    /Continue to Stripe|Pro is active/,
  );
  assert.match(
    panel({ ...configured, plan: "Pro", subscription: "active" }, "return"),
    /Pro is active/,
  );
  const failed = panel({ ...configured, subscription: "past_due" });
  assert.match(failed, /Manage billing/);
  assert.doesNotMatch(failed, /Continue to Stripe/);
});
test("manual reminder has one copy action and an encoded email draft", () => {
  const html = render(Dialog, {
    w,
    m: { type: "mail", i: w.invoices[0], s: w.reminders[0] },
  });
  assert.equal(html.match(/Copy message/g)?.length, 1);
  assert.match(html, /mailto:.*subject=.*body=/);
});
