import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { freeLimit } from "../shared/plans.js";

// Point-in-time counts. Subscription status is distinct from settled revenue.
export function metrics(db) {
  return db
    .prepare(
      `WITH summary AS (
    SELECT json_extract(workspace,'$.subscription') status,
      json_extract(workspace,'$.period') period,
      json_extract(workspace,'$.plan') plan,
      json_extract(workspace,'$.ending') ending,
      json_extract(workspace,'$.verified') verified,
      json_array_length(workspace,'$.invoices') invoices,
      (SELECT COUNT(*) FROM json_each(workspace,'$.invoices') WHERE json_extract(value,'$.state')='Open') open_count
    FROM accounts)
    SELECT COUNT(*) accounts, COUNT(*) FILTER(WHERE verified) verified,
      COUNT(*) FILTER(WHERE invoices>0) with_invoices,
      COUNT(*) FILTER(WHERE plan='Free' AND open_count>=?) at_free_limit,
      (SELECT COUNT(*) FROM pro_interest WHERE period='month') interested_monthly,
      (SELECT COUNT(*) FROM pro_interest WHERE period='year') interested_annual,
      (SELECT COUNT(*) FROM checkout WHERE expires>unixepoch()) unresolved_checkouts,
      COUNT(*) FILTER(WHERE status='active' AND period='month') active_monthly,
      COUNT(*) FILTER(WHERE status='active' AND period='year') active_annual,
      COUNT(*) FILTER(WHERE status='active' AND ending) ending,
      COUNT(*) FILTER(WHERE status='trialing') trials,
      COUNT(*) FILTER(WHERE status='past_due') past_due FROM summary`,
    )
    .get(freeLimit);
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const file = process.env.DATABASE_PATH || "data/pay.db";
  if (!existsSync(file)) {
    console.error("Start PayNudge once to initialize its database.");
    process.exitCode = 1;
  } else {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      console.table(metrics(db));
    } finally {
      db.close();
    }
  }
}
