import { createHmac, timingSafeEqual } from "node:crypto";
import { check, createWorkspace, log } from "../shared/model.js";
const env = process.env;
export const mailReady = !!(
  env.ENABLE_EMAIL === "yes" &&
  env.RESEND_KEY &&
  env.FROM_EMAIL
);
export const billingReady = !!(
  env.STRIPE_KEY &&
  env.STRIPE_WEBHOOK_SECRET &&
  env.PRICE_MONTH &&
  env.PRICE_YEAR &&
  env.ORIGIN
);
export async function send({ msg, pdf, sender, email }, key) {
  check(mailReady);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: "Bearer " + env.RESEND_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({
      from:
        sender.replace(/[<>"\\,]/g, "") +
        " via PayNudge <" +
        env.FROM_EMAIL +
        ">",
      to: [msg.to],
      reply_to: email,
      subject: msg.subject,
      text: msg.text,
      attachments: pdf
        ? [{ filename: "invoice.pdf", content: pdf }]
        : undefined,
    }),
  });
  check(r.ok, "Email service HTTP " + r.status);
}
async function stripe(path, fields, key) {
  const result = await fetch("https://api.stripe.com/v1/" + path, {
    method: fields ? "POST" : "GET",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + env.STRIPE_KEY,
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: fields ? new URLSearchParams(fields) : undefined,
  });
  check(result.ok, "Billing is unavailable. Try again later.");
  return result.json();
}
export async function billing(store, owner, period) {
  check(billingReady, "Billing has not been configured.");
  let { customer, email, subscription } = store.get(
    "SELECT customer,email,subscription FROM accounts WHERE id=?",
    owner,
  );
  const url = env.ORIGIN + "/settings";
  if (!customer) {
    customer = (await stripe("customers", { email }, "customer-" + owner)).id;
    store.run("UPDATE accounts SET customer=? WHERE id=?", customer, owner);
  }
  if (subscription || period === "portal")
    return stripe("billing_portal/sessions", { customer, return_url: url });
  check(["year", "month"].includes(period));
  return stripe(
    "checkout/sessions",
    {
      customer,
      mode: "subscription",
      "line_items[0][price]":
        period === "year" ? env.PRICE_YEAR : env.PRICE_MONTH,
      "line_items[0][quantity]": "1",
      success_url: url,
      cancel_url: url,
    },
    "checkout-" + owner + "-" + period + "-" + Math.floor(Date.now() / 1800000),
  );
}
export function verify(body, header, secret) {
  const parts = header.split(","),
    ts = parts.find((p) => p.startsWith("t="))?.slice(2);
  const digest = createHmac("sha256", secret)
    .update(ts + "." + body)
    .digest();
  check(
    Math.abs(Date.now() / 1000 - Number(ts)) < 300 &&
      parts.some(
        (p) =>
          /^v1=[a-f0-9]{64}$/.test(p) &&
          timingSafeEqual(Buffer.from(p.slice(3), "hex"), digest),
      ),
    "Bad signature",
  );
  return JSON.parse(body);
}
export async function webhook(store, body, header) {
  check(billingReady);
  const event = verify(body, header, env.STRIPE_WEBHOOK_SECRET);
  if (
    !event.type.startsWith("customer.subscription.") ||
    store.get("SELECT id FROM events WHERE id=?", event.id)
  )
    return;
  const customer = event.data.object.customer,
    account = store.get("SELECT id FROM accounts WHERE customer=?", customer);
  if (!account) return;
  const { data } = await stripe(
    "subscriptions?status=all&customer=" + encodeURIComponent(customer),
  );
  const valid = data.filter(
    (s) =>
      !["canceled", "incomplete_expired"].includes(s.status) &&
      s.items.data.some((i) =>
        [env.PRICE_MONTH, env.PRICE_YEAR].includes(i.price.id),
      ),
  );
  const sub =
    valid.find((s) => ["active", "trialing"].includes(s.status)) || valid[0];
  store.transaction(() => {
    if (!store.run("INSERT OR IGNORE INTO events VALUES(?)", event.id).changes)
      return;
    const w = store.load(account.id);
    w.plan =
      sub && ["active", "trialing"].includes(sub.status) ? "Pro" : "Free";
    w.subscription = sub?.status || "cancelled";
    w.renewal =
      sub?.items.data[0].current_period_end || sub?.current_period_end || null;
    w.ending = !!sub?.cancel_at_period_end;
    if (w.plan === "Free" && !w.savedStages) {
      w.savedStages = w.reminders;
      w.reminders = createWorkspace(w.sender).reminders;
    }
    if (w.plan === "Pro" && w.savedStages) {
      w.reminders = w.savedStages;
      delete w.savedStages;
    }
    w.period = sub?.items.data.find((i) => i.price.id === env.PRICE_YEAR)
      ? "year"
      : "month";
    w.billingHistory = [
      {
        at: new Date().toISOString(),
        status: w.subscription,
        plan: w.plan,
        period: w.period,
        ending: w.ending,
      },
      ...(w.billingHistory || []),
    ].slice(0, 50);
    log(w, "Billing · " + w.subscription);
    store.run(
      "UPDATE accounts SET subscription=? WHERE id=?",
      sub?.id || null,
      account.id,
    );
    store.save(account.id, w);
  });
}

export async function accountCode(to, purpose, code) {
  check(mailReady, "Account email delivery is not configured.");
  const action =
    purpose === "verify"
      ? "Verify your PayNudge email"
      : "Reset your PayNudge password";
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + env.RESEND_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "PayNudge <" + env.FROM_EMAIL + ">",
      to: [to],
      subject: action,
      text:
        action +
        " by pasting this single-use code in PayNudge within 15 minutes.\n\n" +
        code +
        "\n\nIf you did not request this, ignore this email.",
    }),
  });
  check(r.ok, "Account email unavailable. Try again later.");
}
export const stripeBilling = {
  ready: billingReady,
  checkout: billing,
  webhook,
};
