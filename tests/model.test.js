import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorkspace,
  update,
  schedule,
  today,
  shift,
  parseCSV,
  headers,
  compose,
  status,
  money,
} from "../shared/model.js";
import { Store, tick } from "../server/store.js";
import { verify } from "../server/providers.js";
import { createHmac } from "node:crypto";
const day = today("UTC");
const row = {
  number: "TEST1",
  name: "Example One",
  email: "test@example.com",
  amount: "1331.29",
  issue: shift(day, -12),
  due: day,
  currency: "USD",
};
const base = createWorkspace("Jamie");
const pro = { ...base, plan: "Pro" };
test("correct cents and state progression across month boundary", () => {
  const w = update(base, "invoice", row),
    i = w.invoices[0];
  assert.equal(i.amount, 133129);
  assert.equal(money(i.amount, i.currency), "$1,331.29");
  assert.deepEqual(
    [-1, 0, 1].map((n) => status(i, shift(day, n))),
    ["Upcoming", "Due", "Overdue"],
  );
  assert.equal(shift("2028-02-28", 1), "2028-02-29");
  assert.throws(() => update(base, "invoice", { ...row, due: "2027-02-29" }));
});
test("free entitlements are enforced on creation and reactivation", () => {
  let w = base;
  for (let j = 0; j < 3; j++)
    w = update(w, "invoice", { ...row, number: "N" + j });
  assert.throws(() => update(w, "invoice", row));
  const draft = update(w, "invoice", { ...row, state: "Draft" });
  assert.throws(() =>
    update(draft, "state", { id: draft.invoices[0].id, state: "Open" }),
  );
  assert.throws(() => update(base, "import", { rows: [row] }));
  assert.throws(() => update(base, "template", base.reminders[0]));
  assert.throws(() => update(base, "invoice", { ...row, pdf: "JVBERi0x" }));
});
test("CSV supports quotes, CRLF and duplicate rollback", () => {
  const rows = parseCSV(
    headers +
      '\r\n123,"Example, LLC",user@example.com,30.01,INR,2026-01-15,2026-01-16\r\n',
  );
  const result = update(pro, "import", { rows });
  assert.equal(result.clients[0].name, "Example, LLC");
  assert.equal(result.invoices[0].amount, 3001);
  assert.throws(() => update(pro, "import", { rows: [...rows, ...rows] }));
  assert.equal(pro.invoices.length, 0);
});
test("PDF and edited contact survive invoice edits", () => {
  let w = update(pro, "invoice", { ...row, pdf: "JVBERi0xLjQK" });
  w = update(w, "client", { ...w.clients[0], name: "New Name" });
  w = update(w, "invoice", { ...row, name: "New Name", id: w.invoices[0].id });
  assert.equal(w.invoices[0].pdf, "JVBERi0xLjQK");
  assert.equal(w.clients.length, 1);
  assert.ok(
    compose(w, w.invoices[0], w.reminders[0]).text.includes("New Name"),
  );
});
test("no stale stages, disabled or stopped reminders", () => {
  let w = update(pro, "invoice", row);
  const i = w.invoices[0];
  assert.deepEqual(
    schedule(w, i).map((s) => s.offset),
    [0, 3, 7, 14],
  );
  w = update(w, "template", { ...w.reminders[1], enabled: false });
  assert.equal(schedule(w, i).length, 3);
  for (const state of ["Draft", "Cancelled", "Paid"]) {
    const closed = update(w, "state", { state, id: i.id });
    assert.equal(schedule(closed, closed.invoices[0]).length, 0);
  }
});
const creds = {
  name: "Tester",
  email: "test@example.com",
  password: "example-password",
  zone: "UTC",
};
async function db(zone = "UTC") {
  const store = new Store(":memory:"),
    token = await store.auth({ ...creds, zone }, true),
    owner = store.owner(token);
  const w = store.change(owner, "invoice", row);
  return { store, owner, token, i: w.invoices[0] };
}
test("account isolation, login, session revocation", async () => {
  const { store, owner, token, i } = await db();
  const two = store.owner(
    await store.auth({ ...creds, email: "two@example.com" }, true),
  );
  assert.notEqual(owner, two);
  assert.equal(store.load(two).invoices.length, 0);
  assert.throws(() => store.change(two, "state", { state: "Paid", id: i.id }));
  assert.equal(store.load(owner).invoices[0].state, "Open");
  await assert.rejects(
    store.auth({ ...creds, password: "wrong-password" }, false),
  );
  assert.equal(store.owner(await store.auth(creds, false)), owner);
  store.logout(token);
  assert.equal(store.owner(token), undefined);
});
const time = (h) => new Date(day + "T" + h + "Z");
test("duplicate workers, timezone, idempotency and pause on payment", async () => {
  const { store, owner, i } = await db("Asia/Kolkata");
  const calls = [],
    send = async ({ msg }, key) => calls.push({ msg, key });
  await tick(store, send, time("03:29"));
  assert.equal(calls.length, 0);
  await Promise.all([
    tick(store, send, time("03:30")),
    tick(store, send, time("03:30")),
  ]);
  await tick(store, send, time("04:30"));
  assert.equal(calls.length, 1);
  assert.ok(calls[0].msg.subject.includes(row.number));
  store.change(owner, "state", { id: i.id, state: "Paid" });
  await tick(store, send, new Date(shift(day, 3) + "T13:00Z"));
  assert.equal(calls.length, 1);
  assert.ok(store.load(owner).invoices[0].paid);
});
test("failure retries with same key, then stops", async () => {
  const { store, owner } = await db();
  let keys = [];
  async function deliver(c, key) {
    keys.push(key);
    if (keys.length === 1) throw Error("mock outage");
  }
  for (const m of ["09:00", "09:04", "09:06", "11:30"])
    await tick(store, deliver, time(m));
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
  assert.match(store.load(owner).activity[0].message, /accepted/);
});
test("Stripe signatures bind both timestamp and raw payload", () => {
  const ts = Math.floor(Date.now() / 1000);
  const digest = createHmac("sha256", "fake")
    .update(ts + ".{}")
    .digest("hex");
  assert.deepEqual(verify("{}", "t=" + ts + ",v1=" + digest, "fake"), {});
  assert.throws(() => verify("[]", "t=" + ts + ",v1=" + digest, "fake"));
});
