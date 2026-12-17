import assert from "node:assert/strict";
import test from "node:test";
import { Readable } from "node:stream";
import { Store } from "../server/store.js";
import { makeHandler } from "../server/main.js";
import { today } from "../shared/model.js";
const origin =
  process.env.ORIGIN || "http://127.0.0.1:" + (process.env.PORT || 4310);
test("handler runs registration, invoice, payment, logout and re-login", async () => {
  const handler = makeHandler(new Store(":memory:"));
  let cookie = "";
  async function post(op, p = {}, expected = 200, from = origin) {
    const req = Object.assign(Readable.from([JSON.stringify(p)]), {
      method: "POST",
      url: "/api/" + op,
      headers: { cookie, origin: from, "content-type": "application/json" },
      socket: { remoteAddress: "127.0.0.1" },
    });
    let reply, code;
    await handler(req, {
      writeHead(c) {
        code = c;
      },
      setHeader(k, v) {
        if (k === "Set-Cookie") {
          assert.match(v, /HttpOnly/);
          cookie = v.split(";")[0];
        }
      },
      end(v) {
        reply = JSON.parse(v);
      },
    });
    assert.equal(code, expected, JSON.stringify(reply));
    return reply;
  }
  const login = {
    name: "Studio",
    email: "test@example.com",
    zone: "UTC",
    password: "test-example-123",
  };
  await post("load", {}, 401);
  await post("register", login, 400, "https://outside.example");
  const initial = await post("register", login);
  assert.equal(initial.plan, "Free");
  assert.equal(initial.secret, undefined);
  assert.equal(initial.salt, undefined);
  const i = {
    name: "Ada",
    email: "ada@example.com",
    number: "01",
    amount: "500.25",
    currency: "INR",
    issue: today("UTC"),
    due: today("UTC"),
  };
  const w = await post("invoice", i);
  assert.equal(w.invoices[0].amount, 50025);
  await post("invoice", i, 400);
  await post("state", { id: w.invoices[0].id, state: "Paid" });
  await post("logout");
  await post("load", {}, 401);
  const back = await post("login", login);
  assert.equal(back.invoices[0].state, "Paid");
});
test("Android and browser share a workspace without sharing a session token", async () => {
  const db = new Store(":memory:"),
    handler = makeHandler(db);
  let cookie = "",
    token;
  async function req(op, p = {}, mobile = false, expected = 200) {
    const headers = {
      "content-type": "application/json",
      ...(mobile
        ? { "x-paynudge-client": "android", authorization: "Bearer " + token }
        : { cookie, origin }),
    };
    let data, status;
    await handler(
      Object.assign(Readable.from([JSON.stringify(p)]), {
        method: "POST",
        url: "/api/" + op,
        headers,
        socket: { remoteAddress: "127.0.0.1" },
      }),
      {
        writeHead(s) {
          status = s;
        },
        setHeader(k, v) {
          if (k === "Set-Cookie") {
            assert.equal(mobile, false);
            cookie = v.split(";")[0];
          }
        },
        end(v) {
          data = JSON.parse(v);
        },
      },
    );
    assert.equal(status, expected, JSON.stringify(data));
    return data;
  }
  const login = {
    email: "studio@example.com",
    name: "Studio",
    zone: "UTC",
    password: "test-password",
  };
  const web = await req("register", login);
  assert.equal(web.token, undefined);
  const native = await req("login", login, true);
  token = native.token;
  assert.equal(token.length, 64);
  const {
    invoices: [invoice],
  } = await req("invoice", {
    ...login,
    number: "X1",
    currency: "USD",
    amount: "15",
    issue: today("UTC"),
    due: today("UTC"),
  });
  assert.equal((await req("load", {}, true)).invoices[0].id, invoice.id);
  await req("state", { id: invoice.id, state: "Paid" }, true);
  assert.equal((await req("load")).invoices[0].state, "Paid");
  await req("deleteClient", { id: invoice.client }, true, 400);
  await req("deleteInvoice", { id: invoice.id }, true);
  await req("deleteClient", { id: invoice.client }, true);
  assert.equal((await req("load")).clients.length, 0);
  const owner = db.owner(token),
    code = db.issue(owner, "reset");
  await db.redeem("reset", code, "another-password");
  await assert.rejects(db.redeem("reset", code, "another-password"));
  await req("load", {}, true, 401);
  await req("load", {}, false, 401);
});
test("native Pro upload, reminder customization and billing adapter", async () => {
  const db = new Store(":memory:");
  const owner = db.owner(
    await db.auth(
      {
        name: "App",
        email: "app@example.com",
        password: "test-password",
        zone: "UTC",
      },
      true,
    ),
  );
  const token = await db.auth(
    { email: "app@example.com", password: "test-password" },
    false,
  );
  db.save(owner, { ...db.load(owner), plan: "Pro" });
  const handler = makeHandler(db, {
    ready: true,
    checkout: async (store, user, period) => {
      assert.equal(user, owner);
      assert.equal(period, "portal");
      return { url: "https://billing.stripe.com/mock" };
    },
  });
  async function send(op, p) {
    let reply;
    const req = Object.assign(Readable.from([JSON.stringify(p)]), {
      method: "POST",
      url: "/api/" + op,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "x-paynudge-client": "android",
        authorization: "Bearer " + token,
      },
      socket: { remoteAddress: "test" },
    });
    await handler(req, {
      writeHead(code) {
        assert.equal(code, 200);
      },
      setHeader() {},
      end(s) {
        reply = JSON.parse(s);
      },
    });
    return reply;
  }
  const data = await send("import", {
    csv: "number,name,email,amount,currency,issue,due\n123,A,a@example.com,15.01,INR,2026-12-12,2026-12-31",
  });
  const i = data.invoices[0];
  assert.equal(i.amount, 1501);
  const w = await send("invoice", {
    ...i,
    name: "A",
    email: "a@example.com",
    amount: "24.00",
    pdf: "JVBERi0xLjQK",
  });
  assert.equal(w.invoices[0].pdf, "JVBERi0xLjQK");
  const more = await send("template", {
    key: -1,
    name: "Past due",
    offset: 21,
    enabled: true,
    subject: "Invoice {{invoice}}",
    body: "Hi {{client}}",
  });
  assert.equal(more.reminders.length, 6);
  assert.equal(
    (await send("billing", { period: "portal" })).url,
    "https://billing.stripe.com/mock",
  );
  assert.ok(
    (await send("contact", { email: "support@example.com", message: "Test" }))
      .ok,
  );
  assert.equal(db.get("SELECT count(*) total FROM support").total, 1);
});
test("verification codes are purpose bound and single-use", async () => {
  const db = new Store(":memory:");
  const owner = db.owner(
    await db.auth(
      {
        name: "App",
        email: "verify@example.com",
        password: "test-password",
        zone: "UTC",
      },
      true,
    ),
  );
  const expired = db.issue(owner, "verify");
  db.run("UPDATE codes SET expires=0 WHERE owner=?", owner);
  await assert.rejects(db.redeem("verify", expired));
  const code = db.issue(owner, "verify");
  await assert.rejects(db.redeem("reset", code, "not-a-real-password"));
  await db.redeem("verify", code);
  assert.equal(db.load(owner).verified, true);
  await assert.rejects(db.redeem("verify", code));
});
