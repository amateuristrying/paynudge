import { existsSync } from "node:fs";
import { billingReady, checkPrice } from "./billing.js";
import { mailReady } from "./providers.js";

function report(name, ok, detail) {
  console.log(ok ? "✓" : "–", name, ok ? "" : detail);
  if (!ok) process.exitCode = 1;
}
report(
  "Web build",
  ["app.html", "main.js", "main.css", "index.html"].every((file) =>
    existsSync("dist/" + file),
  ),
  "Run npm run build",
);
report(
  "HTTPS origin",
  /^https:\/\/[\w.-]+(:\d+)?$/.test(process.env.ORIGIN || ""),
  "Configure ORIGIN for public use",
);
report(
  "Email settings",
  mailReady,
  "Set ENABLE_EMAIL=yes, RESEND_KEY and FROM_EMAIL",
);
report(
  "Stripe settings",
  billingReady,
  "Set STRIPE_KEY, STRIPE_WEBHOOK_SECRET, ORIGIN and two different price IDs",
);
if (billingReady) {
  console.log(
    "Stripe mode",
    process.env.STRIPE_KEY.includes("_live_") ? "live" : "test or unrecognized",
  );
  for (const period of ["month", "year"]) {
    try {
      await checkPrice(period);
      report("Pro " + period, true);
    } catch {
      report(
        "Pro " + period,
        false,
        "Check price, API permissions and connectivity",
      );
    }
  }
}
console.log(
  "No checkout created or email sent. Verify webhook delivery, checkout, portal and sender separately in test mode.",
);
