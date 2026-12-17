import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { Store } from "../server/store.js";
Object.assign(process.env, {
  ENABLE_EMAIL: "yes",
  FROM_EMAIL: "billing@example.com",
  RESEND_KEY: "mock",
  STRIPE_KEY: "mock",
  STRIPE_WEBHOOK_SECRET: "test",
  PRICE_MONTH: "monthly",
  PRICE_YEAR: "annual",
  ORIGIN: "https://example.com",
});
const provider = await import("../server/providers.js");
test("email adapter sends rendered body, replay key and attachment to mocked transport", async (t) => {
  const request = t.mock.method(global, "fetch", async () =>
    Response.json({ id: "1" }),
  );
  await provider.send(
    {
      sender: "Sam",
      email: "sam@example.com",
      msg: { to: "accounts@example.com", subject: "Test", text: "Message" },
      pdf: "JVBERi0x",
    },
    "job-1",
  );
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, "https://api.resend.com/emails");
  assert.equal(options.headers["Idempotency-Key"], "job-1");
  assert.equal(JSON.parse(options.body).attachments[0].content, "JVBERi0x");
});
test("mock checkout and signed subscription updates enforce payment failure and renewal", async (t) => {
  const store = new Store(":memory:");
  const owner = store.owner(
    await store.auth(
      {
        name: "A",
        email: "a@example.com",
        password: "test-password",
        zone: "UTC",
      },
      true,
    ),
  );
  let status = null;
  t.mock.method(global, "fetch", async (url, opts) => {
    if (url.endsWith("prices/annual")) return Response.json(price("annual"));
    if (url.endsWith("/customers")) return Response.json({ id: "cus_1" });
    if (url.endsWith("/checkout/sessions")) {
      assert.equal(opts.body.get("line_items[0][price]"), "annual");
      assert.equal(opts.body.get("customer"), "cus_1");
      assert.equal(
        opts.body.get("cancel_url"),
        "https://example.com/settings?billing=cancel&plan=year",
      );
      assert.equal(
        opts.body.get("success_url"),
        "https://example.com/settings?billing=return",
      );
      return Response.json({
        id: "cs_1",
        customer: "cus_1",
        url: "https://checkout.stripe.com/mock",
      });
    }
    if (url.includes("subscriptions?"))
      return Response.json({
        data: [
          {
            id: "sub_1",
            customer: "cus_1",
            status,
            items: {
              data: [
                { price: { id: "annual" }, current_period_end: 1893456000 },
              ],
            },
          },
        ],
      });
    throw Error("Unexpected request");
  });
  const r = await provider.billing(store, owner, "year");
  assert.equal(r.url, "https://checkout.stripe.com/mock");
  assert.equal(store.load(owner).plan, "Free");
  const ts = Math.floor(Date.now() / 1000);
  async function hook(id) {
    const payload = JSON.stringify({
      id,
      type: "customer.subscription.updated",
      data: { object: { customer: "cus_1" } },
    });
    await provider.webhook(
      store,
      payload,
      "t=" +
        ts +
        ",v1=" +
        createHmac("sha256", "test")
          .update(ts + "." + payload)
          .digest("hex"),
    );
  }
  status = "active";
  await hook("one");
  assert.equal(store.load(owner).plan, "Pro");
  assert.equal(store.load(owner).renewal, 1893456000);
  status = "past_due";
  await hook("one");
  assert.equal(store.load(owner).plan, "Pro");
  await hook("two");
  assert.equal(store.load(owner).plan, "Free");
  status = "active";
  await hook("three");
  assert.equal(store.load(owner).plan, "Pro");
  status = "canceled";
  await hook("four");
  assert.equal(store.load(owner).plan, "Free");
});

function price(id) {
  const annual = id === "annual";
  return {
    id,
    active: true,
    currency: "usd",
    unit_amount: annual ? 2500 : 250,
    billing_scheme: "per_unit",
    recurring: {
      interval: annual ? "year" : "month",
      interval_count: 1,
      usage_type: "licensed",
    },
  };
}
async function fixture(t, file = ":memory:") {
  const db = new Store(file);
  t.after(() => {
    if (db.db.isOpen) db.db.close();
  });
  const owner = db.owner(
    await db.auth(
      {
        name: "Studio",
        email: "studio@example.com",
        password: "test-password",
        zone: "UTC",
      },
      true,
    ),
  );
  const state = { orders: new Map(), keys: [], subs: [], amount: 250 };
  t.mock.method(global, "fetch", async (url, opts) => {
    const path = url.split("/v1/")[1];
    if (path === "customers") return Response.json({ id: "cus_1" });
    if (path === "prices/monthly")
      return Response.json({ ...price("monthly"), unit_amount: state.amount });
    if (path === "prices/annual") return Response.json(price("annual"));
    if (path.startsWith("subscriptions?"))
      return state.down
        ? new Response(null, { status: 503 })
        : Response.json({ data: state.subs });
    if (path === "billing_portal/sessions")
      return Response.json({ url: "https://billing.stripe.com/portal" });
    if (path === "checkout/sessions") {
      const key = opts.headers["Idempotency-Key"];
      state.keys.push(key);
      if (!state.orders.has(key)) {
        const id = "cs_" + state.orders.size;
        state.orders.set(key, {
          id,
          status: "open",
          customer: "cus_1",
          url: "https://checkout.stripe.com/" + id,
          fields: String(opts.body),
        });
      }
      if (state.timeout) throw Error("timeout");
      const order = state.orders.get(key);
      assert.equal(order.fields, String(opts.body));
      return Response.json(order);
    }
    const order = Array.from(state.orders.values()).find((o) =>
      path.startsWith("checkout/sessions/" + o.id),
    );
    if (order) {
      if (path.endsWith("/expire")) order.status = "expired";
      return Response.json(order);
    }
    throw Error("Unexpected endpoint " + path);
  });
  return { db, owner, state, buy: (p) => provider.billing(db, owner, p) };
}
test("a retry after a lost response reuses the order, switching intervals expires the previous URL", async (t) => {
  const { state, buy } = await fixture(t);
  state.timeout = true;
  await assert.rejects(buy("month"), /reach billing/);
  state.timeout = false;
  const first = await buy("month");
  assert.equal(state.keys[0], state.keys[1]);
  assert.deepEqual(first, await buy("month"));
  const second = await buy("year");
  assert.notEqual(second.url, first.url);
  assert.deepEqual(
    [...state.orders.values()].map((o) => o.status),
    ["expired", "open"],
  );
});
test("rejects a malformed interval, unexpected price, concurrent checkout and uncertain completion", async (t) => {
  const { state, buy } = await fixture(t);
  await assert.rejects(buy("forever"), /valid plan/);
  state.amount = 25000;
  await assert.rejects(buy("month"), /price/);
  assert.equal(state.orders.size, 0);
  const pending = buy("year");
  await assert.rejects(buy("month"), /updating/);
  await pending;
  const order = [...state.orders.values()][0];
  order.status = "complete";
  await assert.rejects(buy("year"), /confirmed/);
  assert.equal(state.orders.size, 1);
});
test("missed events recover from Stripe and existing subscriptions use the portal", async (t) => {
  const { state, buy, db, owner } = await fixture(t);
  db.interest(owner, "year");
  await buy("year");
  const { reconcileDue, refresh } = await import("../server/billing.js");
  state.subs = [
    {
      customer: "cus_other",
      id: "sub",
      status: "active",
      items: { data: [{ price: { id: "annual" } }] },
    },
  ];
  await refresh(db, owner);
  assert.equal(db.load(owner).plan, "Free");
  state.subs[0].customer = "cus_1";
  db.run("DELETE FROM billing_sync");
  await reconcileDue(db);
  assert.equal(db.load(owner).plan, "Pro");
  assert.equal(db.get("SELECT * FROM pro_interest"), undefined);
  assert.equal((await buy("month")).url, "https://billing.stripe.com/portal");
  assert.equal(db.load(owner).billingHistory.length, 1);
  state.down = true;
  await assert.rejects(refresh(db, owner));
  assert.equal(db.load(owner).plan, "Pro");
  state.down = false;
  state.subs[0].status = "past_due";
  await refresh(db, owner);
  assert.equal(db.load(owner).plan, "Free");
  assert.match((await buy("year")).url, /billing.stripe/);
  assert.equal(state.orders.size, 1);
});

test("checkout survives a database close and reopen after a lost response", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "paynudge-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const file = join(directory, "pay.db");
  const { db, state, buy, owner } = await fixture(t, file);
  state.timeout = true;
  await assert.rejects(buy("year"));
  db.db.close();
  const restored = new Store(file);
  try {
    state.timeout = false;
    const result = await provider.billing(restored, owner, "year");
    assert.equal(result.url, "https://checkout.stripe.com/cs_0");
    assert.equal(state.orders.size, 1);
    assert.equal(state.keys[0], state.keys[1]);
    assert.equal(restored.load(owner).plan, "Free");
  } finally {
    restored.db.close();
  }
});
test("signed checkout event can be retried after outage and only matching prices grant Pro", async (t) => {
  const { db, state, buy, owner } = await fixture(t);
  await buy("month");
  const ts = Math.floor(Date.now() / 1000);
  const hook = (id, timestamp = ts) => {
    const payload = JSON.stringify({
      type: "checkout.session.completed",
      id,
      data: { object: { customer: "cus_1", payment_status: "paid" } },
    });
    const digest = createHmac("sha256", "test")
      .update(timestamp + "." + payload)
      .digest("hex");
    return provider.webhook(db, payload, "t=" + timestamp + ",v1=" + digest);
  };
  await assert.rejects(hook("old", ts - 400), /Bad signature/);
  state.subs = [
    {
      id: "sub",
      customer: "cus_1",
      status: "active",
      items: { data: [{ price: { id: "another-product" } }] },
    },
  ];
  await hook("unrelated");
  assert.equal(db.load(owner).plan, "Free");
  state.subs[0].items.data[0].price.id = "monthly";
  state.down = true;
  await assert.rejects(hook("evt"));
  assert.equal(db.get("SELECT id FROM events WHERE id='evt'"), undefined);
  state.down = false;
  await hook("evt");
  assert.equal(db.load(owner).plan, "Pro");
  await hook("evt");
  assert.equal(db.load(owner).billingHistory.length, 1);
});
