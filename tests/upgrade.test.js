import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { Store } from "../server/store.js";
import { makeHandler } from "../server/main.js";
import { metrics } from "../server/metrics.js";
import { createWorkspace } from "../shared/model.js";

function client(db, provider) {
  const handler = makeHandler(db, provider);
  let cookie = "";
  return async (op, data = {}, expected = 200) => {
    const req = Object.assign(Readable.from([JSON.stringify(data)]), {
      method: "POST",
      url: "/api/" + op,
      socket: { remoteAddress: "test" },
      headers: {
        origin:
          process.env.ORIGIN ||
          "http://127.0.0.1:" + (process.env.PORT || 4310),
        cookie,
        "content-type": "application/json",
      },
    });
    let result, status;
    await handler(req, {
      setHeader(key, val) {
        if (key === "Set-Cookie") cookie = val.split(";")[0];
      },
      writeHead(code) {
        status = code;
      },
      end(json) {
        result = JSON.parse(json);
      },
    });
    assert.equal(status, expected);
    return result;
  };
}
const account = {
  name: "Test",
  email: "owner@example.test",
  password: "local-tests-only",
  zone: "UTC",
};
test("Pro interest is private, replaceable, revocable and never grants access", async (t) => {
  const db = new Store(":memory:");
  t.after(() => db.db.close());
  const post = client(db, { ready: false });
  await post("proInterest", { period: "month" }, 401);
  await post("register", account);
  await post("proInterest", { period: "unknown" }, 400);
  await post("proInterest", { period: "month" });
  const state = await post("proInterest", { period: "year", plan: "Pro" });
  assert.equal(state.plan, "Free");
  assert.equal(state.proInterest, "year");
  assert.equal(metrics(db.db).interested_monthly, 0);
  assert.equal(metrics(db.db).interested_annual, 1);
  await post("logout");
  assert.equal(
    (await post("register", { ...account, email: "b@example.test" }))
      .proInterest,
    null,
  );
  await post("logout");
  assert.equal((await post("login", account)).proInterest, "year");
  await post("proInterest", { period: null });
  assert.equal(metrics(db.db).interested_annual, 0);
});
test("checkout return ignores forged payment details and refreshes only the authenticated account", async (t) => {
  const db = new Store(":memory:");
  t.after(() => db.db.close());
  const seen = [];
  const post = client(db, {
    ready: true,
    refresh: async (store, owner) => seen.push(store.load(owner).email),
  });
  await post("billingSync", {}, 401);
  await post("register", account);
  await post("proInterest", { period: "month" }, 400);
  const w = await post("billingSync", {
    customer: "someone_else",
    plan: "Pro",
    subscription: "active",
  });
  assert.equal(w.plan, "Free");
  assert.deepEqual(seen, [account.email]);
});
test("metrics separate trials, active plans and failed payments without contact information", () => {
  const db = new Store(":memory:");
  for (const status of ["trialing", "active", "past_due"]) {
    db.run(
      "INSERT INTO accounts(id,email,workspace) VALUES(?,?,?)",
      status,
      status + "@example.test",
      JSON.stringify({
        ...createWorkspace("Example"),
        plan: status === "past_due" ? "Free" : "Pro",
        subscription: status,
        period: "year",
      }),
    );
  }
  const result = metrics(db.db);
  assert.equal(result.active_annual, 1);
  assert.equal(result.active_monthly, 0);
  assert.equal(result.trials, 1);
  assert.equal(result.past_due, 1);
  assert.ok(Object.values(result).every(Number.isInteger));
  db.db.close();
});
