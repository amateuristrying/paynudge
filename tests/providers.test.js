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
  let status = "active";
  t.mock.method(global, "fetch", async (url, opts) => {
    if (url.endsWith("/customers")) return Response.json({ id: "cus_1" });
    if (url.endsWith("/checkout/sessions")) {
      assert.equal(opts.body.get("line_items[0][price]"), "annual");
      assert.equal(opts.body.get("customer"), "cus_1");
      return Response.json({ url: "https://checkout.stripe.com/mock" });
    }
    if (url.includes("subscriptions?"))
      return Response.json({
        data: [
          {
            id: "sub_1",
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
