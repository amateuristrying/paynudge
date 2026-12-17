import { BillingUnavailable, reconcileDue } from "./billing.js";
import { isPeriod } from "../shared/plans.js";
import http from "node:http";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { extname } from "node:path";
import { Store, tick } from "./store.js";
import { mailReady, accountCode, stripeBilling, send } from "./providers.js";
import { check, email, id, parseCSV } from "../shared/model.js";
const port = Number(process.env.PORT || 4310),
  origin = process.env.ORIGIN || "http://127.0.0.1:" + port;
export function makeHandler(store, provider = stripeBilling) {
  const attempts = new Map();
  return async function handler(req, res) {
    const reply = (code, body) => {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(body));
    };
    try {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      );
      if (req.method === "GET") {
        const url = new URL(req.url, origin);
        const route = url.pathname.slice(1);
        let name = route;
        if (!route) name = "index.html";
        else if (
          /^(how|features|pricing|faq|why|terms|privacy|contact)$/.test(route)
        )
          name = route + ".html";
        else if (
          /^(login|register|forgot|reset|verify|(demo-)?(dashboard|invoices|clients|reminders|activity|settings))$/.test(
            route,
          )
        )
          name = "app.html";
        else if (
          !/^(index\.html|main\.(js|css)|theme\.js|robots\.txt|sitemap\.xml|icon(192|512|1024)\.png|sky\.webp|social\.png|app\.webmanifest|mark\.svg)$/.test(
            route,
          )
        )
          return reply(404, { error: "Page not found." });
        const path = "dist/" + name;
        if (!existsSync(path))
          return reply(503, { error: "The website build is missing." });
        const mime = {
          ".html": "text/html; charset=utf-8",
          ".xml": "application/xml",
          ".txt": "text/plain",
          ".js": "text/javascript",
          ".css": "text/css",
          ".png": "image/png",
          ".svg": "image/svg+xml",
          ".webp": "image/webp",
          ".webmanifest": "application/manifest+json",
        }[extname(path)];
        if (!mime) return reply(404, {});
        res.writeHead(200, { "Content-Type": mime });
        return res.end(readFileSync(path));
      }
      check(req.method === "POST" && req.url.startsWith("/api/"));
      const op = req.url.slice(5);
      let raw = "";
      req.setEncoding("utf8");
      for await (const data of req) {
        raw += data;
        check(raw.length < 3200000, "File too large.");
      }
      if (op === "stripe") {
        await provider.webhook(
          store,
          raw,
          req.headers["stripe-signature"] || "",
        );
        return reply(200, { ok: true });
      }
      const native =
        req.headers["x-paynudge-client"] === "android" &&
        !req.headers.origin &&
        !req.headers.cookie;
      check(
        (native || req.headers.origin === origin) &&
          req.headers["content-type"]?.split(";")[0] === "application/json",
        "Check server origin.",
      );
      const p = JSON.parse(raw);
      if (op === "import" && typeof p.csv === "string")
        p.rows = parseCSV(p.csv);
      if (op === "contact") {
        const key = "support-" + req.socket.remoteAddress;
        const recent = (attempts.get(key) || []).filter(
          (n) => n > Date.now() - 60000,
        );
        check(
          recent.length < 5,
          "Please wait before submitting another request.",
        );
        check(
          typeof p.message === "string" &&
            p.message.trim() &&
            p.message.length <= 2000,
          "Enter a message of 1–2000 characters.",
        );
        attempts.set(key, [...recent, Date.now()]);
        store.run(
          "INSERT INTO support VALUES(?,?,?,?)",
          id(),
          email(p.email),
          p.message.trim(),
          Date.now(),
        );
        return reply(200, { ok: true });
      }
      if (["forgot", "verifyRequest", "reset", "verify"].includes(op)) {
        check(mailReady, "Account email delivery is not configured.");
        const key = "codes-" + req.socket.remoteAddress;
        const recent = (attempts.get(key) || []).filter(
          (n) => n > Date.now() - 60000,
        );
        check(recent.length < 8, "Please wait before requesting another code.");
        attempts.set(key, [...recent, Date.now()]);
        if (op === "forgot" || op === "verifyRequest") {
          const address = email(p.email),
            owner = store.get(
              "SELECT id FROM accounts WHERE email=?",
              address,
            )?.id;
          const purpose = op === "forgot" ? "reset" : "verify";
          if (owner)
            accountCode(address, purpose, store.issue(owner, purpose)).catch(
              () => console.error("Account email failed"),
            );
        } else await store.redeem(op, p.code, p.password);
        return reply(200, { ok: true });
      }
      let token = native
        ? req.headers.authorization?.match(/^Bearer ([0-9a-f]{64})$/)?.[1] || ""
        : req.headers.cookie?.match(/(?:^|; )pn=([a-f0-9]{64})/)?.[1] || "";
      if (["login", "register", "logout"].includes(op)) {
        if (op === "logout") {
          store.logout(token);
          token = "";
        } else {
          const key = req.socket.remoteAddress;
          const recent = (attempts.get(key) || []).filter(
            (n) => n > Date.now() - 60000,
          );
          check(recent.length < 15, "Too many sign-ins. Wait one minute.");
          attempts.set(key, [...recent, Date.now()]);
          token = await store.auth(p, op === "register");
        }
        if (!native)
          res.setHeader(
            "Set-Cookie",
            "pn=" +
              token +
              "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" +
              (token ? 604800 : 0) +
              (origin.startsWith("https:") ? "; Secure" : ""),
          );
        if (!token) return reply(200, {});
      }
      const owner = store.owner(token);
      if (!owner) return reply(401, { error: "Please sign in." });
      if (["billing", "billingSync"].includes(op)) {
        const key = "billing-" + owner;
        const recent = (attempts.get(key) || []).filter(
          (n) => n > Date.now() - 60000,
        );
        check(
          recent.length < 10,
          "Please wait a minute before checking billing again.",
        );
        attempts.set(key, [...recent, Date.now()]);
      }
      if (op === "proInterest") {
        check(
          p.period === null ||
            (!provider.ready &&
              isPeriod(p.period) &&
              store.load(owner).plan === "Free"),
          "Choose a valid plan.",
        );
        store.interest(owner, p.period);
      }
      if (op === "billingSync") {
        check(provider.ready && provider.refresh, "Billing is unavailable.");
        await provider.refresh(store, owner);
      }
      if (op === "billing")
        return reply(200, {
          url: (await provider.checkout(store, owner, p.period)).url,
        });
      const state = [
        "login",
        "register",
        "load",
        "billingSync",
        "proInterest",
      ].includes(op)
        ? store.load(owner)
        : store.change(owner, op, p);
      const result = {
        ...state,
        mailReady: mailReady && !!state.verified,
        accountMail: mailReady,
        billingReady: provider.ready,
        proInterest:
          store.get("SELECT period FROM pro_interest WHERE owner=?", owner)
            ?.period || null,
      };
      delete result.savedStages;
      if (native && ["login", "register"].includes(op)) result.token = token;
      reply(200, result);
    } catch (e) {
      if (e instanceof BillingUnavailable)
        return reply(503, { error: e.message });
      if (e.code && e.code.startsWith("ERR_SQLITE")) {
        console.error("Database request failed", e.code);
        return reply(503, { error: "Service busy. Try again." });
      }
      reply(400, {
        error:
          e.constructor === Error && !e.code
            ? e.message
            : "Check your request.",
      });
    }
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  mkdirSync("data", { recursive: true, mode: 0o700 });
  const store = new Store(process.env.DATABASE_PATH || "data/pay.db");
  http
    .createServer(makeHandler(store))
    .listen(port, "127.0.0.1", () => console.log("PayNudge at " + origin));
  async function run() {
    try {
      await tick(store, send);
    } catch (e) {
      console.error(e.message);
    } finally {
      setTimeout(run, 60000);
    }
  }
  if (mailReady) run();
  async function syncBilling() {
    try {
      await reconcileDue(store);
    } catch {
      console.error("Billing sync failed.");
    } finally {
      setTimeout(syncBilling, 60000);
    }
  }
  if (stripeBilling.ready) syncBilling();
}
