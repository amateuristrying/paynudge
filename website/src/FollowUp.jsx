import React, { useState } from "react";
import { ArrowRight, ChevronRight, Mail, CalendarClock } from "lucide-react";
import {
  active,
  compose,
  createWorkspace,
  dateLabel,
  money,
  needsFollowUp,
  shift,
} from "../../shared/model.js";

export function FollowUp({ w, day, modal }) {
  const due = needsFollowUp(w, day);
  const promises = w.invoices
    .filter((i) => active(i) && i.promise >= day)
    .sort((a, b) => a.promise.localeCompare(b.promise));
  if (!w.invoices.length)
    return (
      <section className="box first-invoice">
        <div>
          <h3>Start with an unpaid invoice</h3>
          <p>
            Add the balance and due date to see when to follow up. Open the
            invoice to review your reminders.
          </p>
        </div>
        <button className="btn light" onClick={() => modal({ type: "new" })}>
          Add your first invoice <ArrowRight />
        </button>
      </section>
    );
  if (!due.length && !promises.length) return null;
  const clients = new Map(w.clients.map((c) => [c.id, c.name]));
  return (
    <section className="box collection">
      <div className="row boxhead">
        <h3>Follow-ups</h3>
        <span>
          {due.length} due · {promises.length} on hold
        </span>
      </div>
      {[...due, ...promises].slice(0, 4).map((i) => (
        <button
          key={i.id}
          className="collection-item"
          onClick={() => modal({ type: "detail", i })}
        >
          <span>
            <strong>{clients.get(i.client)}</strong>
            <small>
              {i.number} ·{" "}
              {i.promise >= day
                ? "Promised by " + dateLabel(i.promise)
                : i.promise
                  ? "Promise missed · " + dateLabel(i.promise)
                  : i.due === day
                    ? "Due today"
                    : "Due " + dateLabel(i.due)}
            </small>
          </span>
          <strong>{money(i.amount, i.currency)}</strong>
          <ChevronRight />
        </button>
      ))}
      {due.length + promises.length > 4 && (
        <button
          className="text all-followups"
          onClick={() => modal({ type: "queue", items: [...due, ...promises] })}
        >
          View all follow-ups <ArrowRight />
        </button>
      )}
    </section>
  );
}
export function PromiseForm({ w, i, day, act, busy }) {
  const [show, change] = useState(false);
  if (i.promise)
    return (
      <div className="promise">
        <strong>
          {i.promise >= day
            ? "Reminders on hold through "
            : "Payment promised by "}
          {dateLabel(i.promise)}
        </strong>
        <button
          className="text"
          disabled={busy}
          onClick={() => act("promise", { id: i.id, until: null })}
        >
          Clear promise
        </button>
      </div>
    );
  if (w.plan !== "Pro")
    return (
      <a className="text" href="#settings">
        Hold reminders for promised payments with Pro <ArrowRight />
      </a>
    );
  if (!show)
    return (
      <button className="text" onClick={() => change(true)}>
        <CalendarClock /> Record a payment promise
      </button>
    );
  return (
    <form
      className="promise"
      onSubmit={(e) => {
        e.preventDefault();
        act("promise", {
          id: i.id,
          until: e.currentTarget.elements.until.value,
        });
      }}
    >
      <label>
        Client promised to pay by
        <input
          name="until"
          type="date"
          required
          min={day}
          defaultValue={shift(day, 3)}
        />
      </label>
      <small>
        Skip reminders through this date. If still unpaid, the invoice returns
        to Follow-ups the next day.
      </small>
      <button className="btn light" disabled={busy}>
        Save promise
      </button>
    </form>
  );
}
export function manualStage(w, i, day) {
  const offset = i.due < day ? 3 : i.due === day ? 0 : -3;
  return (
    w.reminders.find((s) => s.offset === offset && s.enabled) ||
    createWorkspace(w.sender).reminders.find((s) => s.offset === offset)
  );
}
export function MailActions({ w, i, s }) {
  const { to, subject, text } = compose(w, i, s);
  const draft =
    "mailto:" +
    encodeURIComponent(to).replace("%40", "@") +
    "?subject=" +
    encodeURIComponent(subject.replace(/[\r\n]/g, " ")) +
    "&body=" +
    encodeURIComponent(text);
  return (
    <>
      <a className="btn" href={draft}>
        <Mail />
        Open email draft
      </a>
      <small>
        Check the recipient and send from your email app.
        {i.pdf ? " Attach the PDF yourself." : ""} This leaves automatic
        reminders unchanged.
      </small>
    </>
  );
}
