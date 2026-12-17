import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import {
  check,
  createWorkspace,
  email,
  update,
  log,
  id,
  schedule,
  compose,
  today,
  scheduledInvoices,
} from "../shared/model.js";
const hash = (token) => createHash("sha256").update(token).digest("hex");
const derive = (password, salt) =>
  promisify(scrypt)(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 });
export class Store {
  constructor(file) {
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY,email TEXT UNIQUE,salt TEXT,secret BLOB, workspace TEXT,customer TEXT UNIQUE, subscription TEXT);
 CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY,owner TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS jobs (key TEXT PRIMARY KEY,tries INTEGER,retry INTEGER,result TEXT);
 CREATE TABLE IF NOT EXISTS codes (owner TEXT, purpose TEXT, digest TEXT UNIQUE, expires INTEGER, PRIMARY KEY(owner,purpose));
 CREATE TABLE IF NOT EXISTS support (id TEXT PRIMARY KEY,email TEXT,message TEXT,created INTEGER);
 CREATE TABLE IF NOT EXISTS checkout (
   owner TEXT PRIMARY KEY, attempt TEXT UNIQUE NOT NULL, period TEXT NOT NULL,
   fields TEXT NOT NULL, session TEXT, expires INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS billing_sync (owner TEXT PRIMARY KEY, due INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS pro_interest (owner TEXT PRIMARY KEY, period TEXT NOT NULL, created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY);`);
  }
  run(sql, ...args) {
    return this.db.prepare(sql).run(...args);
  }
  get(sql, ...args) {
    return this.db.prepare(sql).get(...args);
  }
  transaction(fn) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  async auth(p, register) {
    const e = email(p.email);
    check(
      typeof p.password === "string" &&
        p.password.length >= 10 &&
        p.password.length <= 256,
      "Use a password with 10–256 characters.",
    );
    const account = this.get(
      "SELECT id,salt,secret FROM accounts WHERE email=?",
      e,
    );
    const salt = account?.salt || id(),
      secret = await derive(p.password, salt);
    let owner = account?.id;
    if (register) {
      check(
        !account &&
          typeof p.name === "string" &&
          p.name.trim() &&
          p.name.length <= 80 &&
          !/[\r\n]/.test(p.name),
        "Check your name or try signing in.",
      );
      check(typeof p.zone === "string");
      owner = id();
      this.run(
        "INSERT INTO accounts(id,email,salt,secret,workspace) VALUES(?,?,?,?,?)",
        owner,
        e,
        salt,
        secret,
        JSON.stringify(createWorkspace(p.name.trim(), p.zone)),
      );
    } else
      check(
        account && timingSafeEqual(account.secret, secret),
        "Incorrect email or password.",
      );
    const token = randomBytes(32).toString("hex");
    this.run("DELETE FROM sessions WHERE expires<=?", Date.now());
    this.run(
      "INSERT INTO sessions VALUES(?,?,?)",
      hash(token),
      owner,
      Date.now() + 604800000,
    );
    return token;
  }
  issue(owner, purpose) {
    check(["verify", "reset"].includes(purpose));
    const code = randomBytes(24).toString("hex");
    this.run(
      "INSERT OR REPLACE INTO codes VALUES(?,?,?,?)",
      owner,
      purpose,
      hash(code),
      Date.now() + 900000,
    );
    return code;
  }
  async redeem(purpose, code, password) {
    check(
      typeof code === "string" && /^[0-9a-f]{48}$/.test(code),
      "Invalid or expired code.",
    );
    const key = hash(code);
    const found = this.get(
      "SELECT owner FROM codes WHERE purpose=? AND digest=? AND expires>?",
      purpose,
      key,
      Date.now(),
    );
    check(found, "Invalid or expired code.");
    const { owner } = found;
    const salt = id();
    if (purpose === "reset")
      check(
        typeof password === "string" &&
          password.length >= 10 &&
          password.length <= 256,
        "Use a password with 10–256 characters.",
      );
    const secret = purpose === "reset" ? await derive(password, salt) : null;
    this.transaction(() => {
      check(
        this.run(
          "DELETE FROM codes WHERE digest=? AND expires>?",
          key,
          Date.now(),
        ).changes,
        "Invalid or expired code.",
      );
      if (purpose === "reset") {
        this.run(
          "UPDATE accounts SET salt=?,secret=? WHERE id=?",
          salt,
          secret,
          owner,
        );
        this.run("DELETE FROM sessions WHERE owner=?", owner);
      }
      const w = this.load(owner);
      w.verified = true;
      log(
        w,
        purpose === "reset"
          ? "Password reset · signed out all sessions"
          : "Account email verified",
      );
      this.save(owner, w);
    });
  }
  owner(token) {
    return this.get(
      "SELECT owner FROM sessions WHERE digest=? AND expires>?",
      hash(token),
      Date.now(),
    )?.owner;
  }
  logout(token) {
    this.run("DELETE FROM sessions WHERE digest=?", hash(token));
  }
  load(owner) {
    const r = this.get(
      "SELECT email,workspace,customer FROM accounts WHERE id=?",
      owner,
    );
    return { ...JSON.parse(r.workspace), email: r.email, portal: !!r.customer };
  }
  interest(owner, period) {
    if (period === null)
      this.run("DELETE FROM pro_interest WHERE owner=?", owner);
    else
      this.run(
        "INSERT OR REPLACE INTO pro_interest VALUES(?,?,?)",
        owner,
        period,
        Date.now(),
      );
  }
  save(owner, w) {
    this.run(
      "UPDATE accounts SET workspace=? WHERE id=?",
      JSON.stringify(w),
      owner,
    );
  }
  change(owner, op, p) {
    return this.transaction(() => {
      const w = update(this.load(owner), op, p);
      this.save(owner, w);
      return w;
    });
  }
}
export async function tick(store, deliver, now = new Date(), limit = 100) {
  for (const { id: owner } of store.db
    .prepare("SELECT id FROM accounts")
    .all()) {
    const w = store.load(owner),
      day = today(w.zone, now);
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        hourCycle: "h23",
        timeZone: w.zone,
      }).format(now),
    );
    if (
      hour < w.hour ||
      w.paused ||
      (process.env.ENABLE_EMAIL === "yes" && !w.verified)
    )
      continue;
    const candidates = scheduledInvoices(w).reverse();
    for (const invoice of candidates) {
      // Never catch up by sending a backlog of stale messages at once.
      const s = schedule(w, invoice)
        .filter((s) => s.date <= day)
        .at(-1);
      if (!s || s.date !== day) continue;
      const key = owner + "-" + invoice.id + "-" + s.key;
      const claim = store.transaction(() => {
        const latest = store.load(owner),
          i = scheduledInvoices(latest).find((x) => x.id === invoice.id);
        if (
          !i ||
          !schedule(latest, i).some((t) => t.key === s.key && t.date === day)
        )
          return;
        const job = store.get("SELECT * FROM jobs WHERE key=?", key);
        if (
          job &&
          (job.retry > now.getTime() || job.tries >= 4 || job.result === "sent")
        )
          return;
        const tries = (job?.tries || 0) + 1;
        store.run(
          "INSERT OR REPLACE INTO jobs VALUES(?,?,?,?)",
          key,
          tries,
          now.getTime() + 120000,
          "sending",
        );
        return {
          tries,
          msg: compose(
            latest,
            i,
            latest.reminders.find((t) => t.key === s.key),
          ),
          pdf: i.pdf,
          sender: latest.sender,
          email: latest.email,
        };
      });
      if (!claim) continue;
      let success = false;
      try {
        await deliver(claim, key);
        success = true;
      } catch (err) {
        console.error("Reminder failed", key, err.message);
      }
      store.transaction(() => {
        const current = store.load(owner),
          i = current.invoices.find((x) => x.id === invoice.id);
        if (success && i) i.done.push(s.key);
        store.run(
          "UPDATE jobs SET result=?,retry=? WHERE key=?",
          success ? "sent" : "failed",
          now.getTime() + 60000 * 5 ** claim.tries,
          key,
        );
        log(
          current,
          success
            ? "Email accepted · " + s.name
            : "Email failed · attempt " + claim.tries + " of 4",
          invoice.number,
          claim.msg,
        );
        store.save(owner, current);
      });
      if (--limit <= 0) return;
    }
  }
}
