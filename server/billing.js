import { isPeriod, prices } from "../shared/plans.js";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { check, createWorkspace, log } from "../shared/model.js";
const env = process.env;
export const billingReady = !!(
  env.STRIPE_KEY &&
  env.STRIPE_WEBHOOK_SECRET &&
  env.PRICE_MONTH &&
  env.PRICE_YEAR &&
  env.ORIGIN &&
  env.PRICE_MONTH !== env.PRICE_YEAR &&
  (/^https:\/\/[^/]+$/.test(env.ORIGIN) ||
    (!env.STRIPE_KEY.includes("_live_") &&
      /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(env.ORIGIN)))
);
async function stripe(path, fields, key) {
  const result = await fetch("https://api.stripe.com/v1/" + path, {
    method: fields ? "POST" : "GET",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + env.STRIPE_KEY,
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: fields ? new URLSearchParams(fields) : undefined,
  }).catch(() => {
    throw new BillingUnavailable("Could not reach billing. Try again later.");
  });
  if (!result.ok)
    throw new BillingUnavailable("Billing is unavailable. Try again later.");
  return result.json();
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

const priceId = (period) =>
  period === "year" ? env.PRICE_YEAR : env.PRICE_MONTH;
const canUsePro = (status) => status === "active" || status === "trialing";
const locks = new Set();

// One server process per database. Keep network calls outside SQLite transactions.
// A competing webhook must be retried, never acknowledged as processed.
async function exclusive(owner, work) {
  if (locks.has(owner))
    throw new BillingUnavailable(
      "Billing is updating. Please retry in a moment.",
    );
  locks.add(owner);
  try {
    return await work();
  } finally {
    locks.delete(owner);
  }
}
export class BillingUnavailable extends Error {}

export async function checkPrice(period) {
  check(billingReady && isPeriod(period), "Billing is not configured.");
  const price = await stripe("prices/" + encodeURIComponent(priceId(period)));
  check(
    price.id === priceId(period) &&
      price.active &&
      price.currency === "usd" &&
      price.unit_amount === prices[period].cents &&
      price.recurring?.interval === period &&
      price.recurring.interval_count === 1 &&
      price.recurring.usage_type === "licensed" &&
      price.billing_scheme === "per_unit" &&
      !price.transform_quantity,
    "The configured price does not match PayNudge Pro. Checkout is paused.",
  );
}
async function subscriptionFor(customer) {
  const params = new URLSearchParams({ status: "all", customer, limit: "100" });
  let fallback;
  for (;;) {
    const { data, has_more } = await stripe("subscriptions?" + params);
    for (const sub of data) {
      if (
        sub.customer !== customer ||
        ["canceled", "incomplete_expired"].includes(sub.status)
      )
        continue;
      const item = sub.items.data.find((i) =>
        [env.PRICE_MONTH, env.PRICE_YEAR].includes(i.price.id),
      );
      if (!item) continue;
      const match = {
        id: sub.id,
        status: sub.status,
        period: item.price.id === env.PRICE_YEAR ? "year" : "month",
        renewal: item.current_period_end || sub.current_period_end || null,
        ending: !!sub.cancel_at_period_end,
      };
      if (canUsePro(sub.status)) return match;
      fallback ||= match;
    }
    if (!has_more) return fallback;
    params.set("starting_after", data.at(-1).id);
  }
}
function applySubscription(store, owner, sub, eventId) {
  store.transaction(() => {
    if (
      eventId &&
      !store.run("INSERT OR IGNORE INTO events VALUES(?)", eventId).changes
    )
      return;
    store.run(
      "INSERT OR REPLACE INTO billing_sync VALUES(?,?)",
      owner,
      Date.now() + 3600000,
    );
    const w = store.load(owner);
    store.run(
      "UPDATE accounts SET subscription=? WHERE id=?",
      sub?.id || null,
      owner,
    );
    if (sub) store.run("DELETE FROM checkout WHERE owner=?", owner);
    if (canUsePro(sub?.status)) store.interest(owner, null);
    if (!sub && !w.subscription && w.plan === "Free") return;
    const next = {
      plan: canUsePro(sub?.status) ? "Pro" : "Free",
      subscription: sub?.status || "cancelled",
      renewal: sub?.renewal || null,
      ending: !!sub?.ending,
      period: sub?.period || w.period || "month",
    };
    if (Object.keys(next).every((k) => w[k] === next[k])) return;
    if (next.plan === "Free" && w.plan === "Pro") {
      w.savedStages = w.reminders;
      w.reminders = createWorkspace(w.sender).reminders;
    }
    if (next.plan === "Pro" && w.savedStages) {
      w.reminders = w.savedStages;
      delete w.savedStages;
    }
    Object.assign(w, next);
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
    store.save(owner, w);
  });
}
async function reconcile(store, owner, customer, eventId) {
  if (!customer) return;
  const sub = await subscriptionFor(customer);
  applySubscription(store, owner, sub, eventId);
  return sub;
}
export async function refresh(store, owner) {
  check(billingReady);
  return exclusive(owner, () =>
    reconcile(
      store,
      owner,
      store.get("SELECT customer FROM accounts WHERE id=?", owner).customer,
    ),
  );
}
export async function reconcileDue(store) {
  if (!billingReady) return;
  const accounts = store.db
    .prepare(
      `SELECT a.id FROM accounts a
    LEFT JOIN billing_sync b ON a.id=b.owner LEFT JOIN checkout c ON c.owner=a.id
    WHERE (a.subscription IS NOT NULL OR c.owner IS NOT NULL)
    AND coalesce(b.due,0)<=? ORDER BY coalesce(b.due,0) LIMIT 25`,
    )
    .all(Date.now());
  for (const { id } of accounts) {
    try {
      await refresh(store, id);
      store.run(
        "DELETE FROM checkout WHERE owner=? AND expires<=?",
        id,
        Date.now() / 1000,
      );
    } catch {
      store.run(
        "INSERT OR REPLACE INTO billing_sync VALUES(?,?)",
        id,
        Date.now() + 300000,
      );
      console.error("Billing refresh failed. Retrying in five minutes.");
    }
  }
}

// Persist the exact Stripe request before doing I/O. A lost response, including a
// server restart between POST and UPDATE, is retried with identical parameters.
async function createSession(store, order) {
  const session = await stripe(
    "checkout/sessions",
    JSON.parse(order.fields),
    order.attempt,
  );
  check(
    session.id && session.customer === JSON.parse(order.fields).customer,
    "Checkout could not be verified.",
  );
  store.run(
    "UPDATE checkout SET session=? WHERE attempt=?",
    session.id,
    order.attempt,
  );
  return session;
}
async function checkout(store, owner, period) {
  check(billingReady, "Billing has not been configured.");
  check(isPeriod(period) || period === "portal", "Choose a valid plan.");
  let { customer, email } = store.get(
    "SELECT customer,email FROM accounts WHERE id=?",
    owner,
  );
  const portal = () =>
    stripe("billing_portal/sessions", {
      customer,
      return_url: env.ORIGIN + "/settings?billing=portal",
    });
  if (period === "portal") {
    check(customer, "No billing account yet.");
    return portal();
  }
  if (customer && (await reconcile(store, owner, customer))) return portal();
  await checkPrice(period);
  if (!customer) {
    customer = (await stripe("customers", { email }, "customer-" + owner)).id;
    check(customer);
    store.run("UPDATE accounts SET customer=? WHERE id=?", customer, owner);
  }
  const now = Math.floor(Date.now() / 1000);
  const old = store.get("SELECT * FROM checkout WHERE owner=?", owner);
  if (old && (old.session || old.expires > now)) {
    const session = old.session
      ? await stripe("checkout/sessions/" + encodeURIComponent(old.session))
      : await createSession(store, old);
    check(session.customer === customer, "Checkout could not be verified.");
    if (session.status === "complete") {
      if (await reconcile(store, owner, customer)) return portal();
      throw new BillingUnavailable(
        "Your payment is being confirmed. Please check again shortly.",
      );
    }
    if (session.status === "open") {
      const fields = JSON.parse(old.fields);
      if (
        old.period === period &&
        fields["line_items[0][price]"] === priceId(period) &&
        session.url &&
        old.expires > now
      )
        return session;
      const expired = await stripe(
        "checkout/sessions/" + encodeURIComponent(session.id) + "/expire",
        {},
      );
      check(expired.status === "expired", "Previous checkout is still open.");
    } else
      check(session.status === "expired", "Unable to confirm checkout status.");
  }
  const expires = now + 7200;
  const fields = JSON.stringify({
    customer,
    mode: "subscription",
    expires_at: expires,
    "line_items[0][price]": priceId(period),
    "line_items[0][quantity]": "1",
    success_url: env.ORIGIN + "/settings?billing=return",
    cancel_url: env.ORIGIN + "/settings?billing=cancel&plan=" + period,
  });
  const attempt = "checkout-" + randomUUID();
  store.run(
    "INSERT OR REPLACE INTO checkout VALUES(?,?,?,?,NULL,?)",
    owner,
    attempt,
    period,
    fields,
    expires,
  );
  return createSession(store, { attempt, fields });
}
export function billing(store, owner, period) {
  return exclusive(owner, async () => {
    const result = await checkout(store, owner, period);
    check(
      result.url &&
        /^https:\/\/(checkout|billing)\.stripe\.com\//.test(result.url),
      "Invalid billing destination.",
    );
    return { url: result.url };
  });
}

export async function webhook(store, body, header) {
  check(billingReady);
  const event = verify(body, header, env.STRIPE_WEBHOOK_SECRET);
  if (
    !(
      event.type.startsWith("customer.subscription.") ||
      [
        "checkout.session.completed",
        "checkout.session.async_payment_succeeded",
        "invoice.paid",
        "invoice.payment_failed",
      ].includes(event.type)
    ) ||
    store.get("SELECT id FROM events WHERE id=?", event.id)
  )
    return;
  const customer = event.data.object.customer;
  if (typeof customer !== "string") return;
  const account = store.get(
    "SELECT id FROM accounts WHERE customer=?",
    customer,
  );
  if (account)
    await exclusive(account.id, () =>
      reconcile(store, account.id, customer, event.id),
    );
}
export const stripeBilling = {
  ready: billingReady,
  checkout: billing,
  webhook,
  refresh,
};
