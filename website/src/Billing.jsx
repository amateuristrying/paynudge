import React from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  CalendarClock,
  Layers,
  FileSpreadsheet,
  ShieldCheck,
} from "lucide-react";
import { active } from "../../shared/model.js";
import { freeLimit, prices, isPeriod } from "../../shared/plans.js";
import { useEntry } from "./motion.jsx";

export function Usage({ w, upgrade }) {
  const count = w.invoices.filter(active).length;
  return (
    <div className="usage">
      <div>
        <strong>Free plan</strong>
        <span>
          {count} of {freeLimit} active invoices
        </span>
        <div className="slots" aria-hidden="true">
          {Array.from({ length: freeLimit }, (_, i) => (
            <i key={i} className={i < count ? "used" : ""} />
          ))}
        </div>
      </div>
      {count >= freeLimit && (
        <p>
          {count > freeLimit
            ? "Only your three oldest open invoices have automatic reminders."
            : "You can still save drafts. Close an invoice or upgrade to activate another."}
        </p>
      )}
      <button className="text" onClick={upgrade}>
        Explore Pro <ArrowUpRight />
      </button>
    </div>
  );
}

export function Billing({ w, plan, selectPlan, act, busy, outcome }) {
  const period = isPeriod(plan) ? plan : w.proInterest || "month",
    price = prices[period];
  const pro = w.plan === "Pro",
    existing = w.subscription && w.subscription !== "cancelled";
  const attention = existing && !pro;
  const portal = w.billingReady && w.portal;
  if (!portal) outcome = null;
  useEntry(period, ".billing-total");
  const manage = (
    <button
      className="btn"
      disabled={busy}
      onClick={() => act("billing", { period: "portal" })}
    >
      Manage billing <ArrowUpRight />
    </button>
  );
  return (
    <section className="box form billing-card" aria-label="Subscription">
      <div className="row">
        <h3>
          {pro
            ? "PayNudge Pro"
            : attention
              ? "Review your subscription"
              : "Upgrade to Pro"}
        </h3>
        <span className="membership">{w.plan} plan</span>
      </div>
      {outcome === "return" && !pro && !attention && (
        <div role="status" className="billing-note">
          Waiting for payment confirmation. Your plan will update when Stripe
          confirms it.{" "}
          <button
            className="text"
            disabled={busy}
            onClick={() => act("billingSync")}
          >
            Check again
          </button>
        </div>
      )}
      {outcome === "cancel" && !pro && (
        <p role="status">
          You left checkout. You can stay on Free or try again.
        </p>
      )}
      {outcome === "return" && pro && (
        <p role="status">
          Pro is active. You can now import invoices and customize reminders.
        </p>
      )}
      {outcome === "portal" && (
        <p role="status">
          Current subscription status · {w.subscription || w.plan}
        </p>
      )}
      {pro || attention ? (
        <>
          {pro ? (
            <p>
              {prices[w.period]?.label} membership
              {w.renewal
                ? " · " +
                  (w.ending ? "Ends " : "Renews ") +
                  new Date(w.renewal * 1000).toLocaleDateString()
                : ""}
            </p>
          ) : (
            <p role="alert">
              Your subscription is {w.subscription.replaceAll("_", " ")}. Check
              your payment method to restore Pro. Your invoices are still here.
            </p>
          )}
          {portal ? (
            manage
          ) : (
            <p>
              Billing is temporarily unavailable.{" "}
              <a className="text" href="#contact">
                Contact support
              </a>
            </p>
          )}
        </>
      ) : (
        <>
          <ul className="perks">
            <li>
              <Layers />
              Track unlimited active invoices
            </li>
            <li>
              <CalendarClock />
              Customize follow-ups and pause them for promised payments
            </li>
            <li>
              <FileSpreadsheet />
              Import invoices by CSV and attach PDFs
            </li>
          </ul>
          <div
            className="intervals"
            role="group"
            aria-label="Billing frequency"
          >
            {Object.entries(prices).map(([key, p]) => (
              <button
                key={key}
                aria-pressed={period === key}
                disabled={busy}
                onClick={() => selectPlan(key)}
              >
                <span>
                  {p.label} {key === "year" && <b>Save $5</b>}
                </span>
                <strong>{p.display}</strong> / {key}
              </button>
            ))}
          </div>
          {w.billingReady ? (
            <>
              <div className="billing-total">
                <ShieldCheck />
                USD {price.display} every {period} until cancelled. Manage
                renewal in Settings.
              </div>
              {!w.accountMail && (
                <p>
                  Automatic email delivery is currently off. You can still
                  prepare reminders manually.
                </p>
              )}
              {outcome !== "return" && (
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() => act("billing", { period })}
                >
                  {busy ? "Opening…" : "Continue to Stripe"} <ArrowUpRight />
                </button>
              )}
              {portal && (
                <button
                  className="text"
                  disabled={busy}
                  onClick={() => act("billing", { period: "portal" })}
                >
                  Open billing history
                </button>
              )}
            </>
          ) : (
            <>
              <div className="billing-total">
                Checkout is not open yet. Join the list for a one-time email
                when Pro is available. No charge or commitment.
              </div>
              {w.proInterest !== period && (
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() => act("proInterest", { period })}
                >
                  {w.proInterest ? "Update preference" : "Notify me about Pro"}
                </button>
              )}
            </>
          )}
          {w.proInterest && (
            <div className="row interest-note" role="status">
              <span>
                <CheckCircle2 /> On the list · {prices[w.proInterest].label} Pro
              </span>
              <button
                className="text"
                disabled={busy}
                onClick={() => act("proInterest", { period: null })}
              >
                Remove me
              </button>
            </div>
          )}
          <a className="text" href="#dashboard">
            Back to dashboard
          </a>
        </>
      )}
      {w.billingHistory?.length > 0 && (
        <details>
          <summary>Subscription history</summary>
          {w.billingHistory.map((b) => (
            <p key={b.at}>
              {new Date(b.at).toLocaleDateString()} · {b.plan} ·{" "}
              {b.status.replaceAll("_", " ")}
            </p>
          ))}
        </details>
      )}
    </section>
  );
}
