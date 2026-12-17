import { freeLimit } from "./plans.js";
export function check(ok, message = "Invalid request") {
  if (!ok) throw Error(message);
}
export function today(zone, now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export const shift = (day, n) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export const dateLabel = (day) =>
  new Date(day + "T12:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
export const currencies = [
  "USD",
  "INR",
  "EUR",
  "GBP",
  "AUD",
  "CAD",
  "SGD",
  "AED",
  "NZD",
  "CHF",
  "ZAR",
  "HKD",
];
export const money = (cents, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
export const active = (i) => i.state === "Open";
export const status = (i, day) =>
  !active(i)
    ? i.state
    : i.due < day
      ? "Overdue"
      : i.due === day
        ? "Due"
        : "Upcoming";
export const id = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
export const stageLabel = (n) =>
  n === 0
    ? "On the due date"
    : Math.abs(n) +
      " day" +
      (Math.abs(n) === 1 ? "" : "s") +
      (n > 0 ? " after" : " before") +
      " the due date";
export const tokens = [
  "client",
  "invoice",
  "amount",
  "due",
  "instructions",
  "sender",
];
export function createWorkspace(sender, zone = "UTC", plan = "Free") {
  today(zone);
  const reminders = [
    [
      -3,
      "Friendly reminder",
      "Upcoming payment for {{invoice}}",
      "Just a quick reminder that invoice {{invoice}} for {{amount}} is due on {{due}}.",
    ],
    [
      0,
      "Due today",
      "Invoice {{invoice}} is due today",
      "Your payment of {{amount}} for invoice {{invoice}} is due today, {{due}}.",
    ],
    [
      3,
      "First follow-up",
      "Following up on {{invoice}}",
      "I’m checking in on invoice {{invoice}} for {{amount}}, which was due on {{due}}. Could you confirm when I can expect payment?",
    ],
    [
      7,
      "Second follow-up",
      "Payment update for {{invoice}}",
      "Invoice {{invoice}} for {{amount}} was due on {{due}}. Please let me know if you need anything from me to complete the payment.",
    ],
    [
      14,
      "Final reminder",
      "Final reminder for invoice {{invoice}}",
      "I’m following up one last time on the {{amount}} outstanding for invoice {{invoice}}, due on {{due}}. Please arrange payment or let me know when to expect it.",
    ],
  ].map(([offset, name, subject, copy], key) => ({
    key,
    name,
    offset,
    subject,
    body:
      "Hi {{client}},\n\n" +
      copy +
      "\n\n{{instructions}}\n\nIf you’ve already paid, thank you. Please disregard this email.\n\nBest,\n{{sender}}",
    enabled: true,
  }));
  return {
    sender,
    zone,
    plan,
    reminders,
    instructions: "Please use the payment details on the original invoice.",
    clients: [],
    invoices: [],
    activity: [],
    hour: 9,
    paused: false,
  };
}
export function compose(w, i, s) {
  const c = w.clients.find((c) => c.id === i.client);
  const map = {
    client: c.name,
    invoice: i.number,
    due: dateLabel(i.due),
    amount: money(i.amount, i.currency),
    sender: w.sender,
    instructions: w.instructions,
  };
  const fill = (str) =>
    str.replace(/{{(\w+)}}/g, (t, k) => (Object.hasOwn(map, k) ? map[k] : t));
  return { to: c.email, subject: fill(s.subject), text: fill(s.body) };
}
export function scheduledInvoices(w) {
  const open = w.invoices.filter(active);
  return w.plan === "Pro" ? open : open.slice(-freeLimit);
}
export function needsFollowUp(w, day = today(w.zone)) {
  return w.invoices
    .filter((i) => active(i) && (i.promise ? i.promise < day : i.due <= day))
    .sort((a, b) => a.due.localeCompare(b.due));
}
export function schedule(w, i) {
  return active(i) && !w.paused
    ? w.reminders
        .filter((s) => s.enabled && !i.done.includes(s.key))
        .map((s) => ({ ...s, date: shift(i.due, s.offset) }))
        .filter(
          (s) =>
            s.date >= i.start &&
            s.date >= i.issue &&
            (!i.promise || s.date > i.promise),
        )
        .sort((a, b) => a.offset - b.offset)
    : [];
}
export function log(w, message, invoice, details) {
  w.activity.unshift({
    at: new Date().toISOString(),
    message,
    invoice,
    details,
  });
  w.activity.length = Math.min(w.activity.length, 500);
}
function clean(s, max = 140) {
  check(
    typeof s === "string" &&
      s.trim().length > 0 &&
      s.length <= max &&
      !/[\r\n\0]/.test(s),
    "Check required fields and text lengths.",
  );
  return s.trim();
}
export function email(s) {
  const e = clean(s, 254).toLowerCase();
  check(
    /^[^\s<>,;@]+@[^\s<>,;@]+\.[^\s<>,;@]+$/.test(e),
    "Enter one valid email address.",
  );
  return e;
}
function client(w, row) {
  const e = email(row.email),
    name = clean(row.name);
  let found = w.clients.find((c) => c.email === e);
  if (row.id)
    check(
      !found || found.id === row.id,
      "This email already belongs to another client.",
    );
  else if (found) {
    check(
      found.name === name,
      "This email already belongs to " + found.name + ".",
    );
    return found.id;
  }
  const c = {
    id: row.id || id(),
    name,
    email: e,
    company: row.company ? clean(row.company) : "",
  };
  if (row.id) {
    let prev = w.clients.find((x) => x.id === row.id);
    check(prev);
    Object.assign(prev, c);
  } else w.clients.unshift(c);
  return c.id;
}
export function update(source, action, p = {}, now = new Date()) {
  const w = structuredClone(source),
    day = today(w.zone, now),
    pro = w.plan === "Pro";
  if (action === "client") client(w, p);
  else if (action === "deleteInvoice") {
    const i = w.invoices.find((item) => item.id === p.id);
    check(i, "Invoice not found.");
    w.invoices = w.invoices.filter((item) => item.id !== p.id);
    log(w, "Invoice deleted · reminders stopped", i.number);
  } else if (action === "deleteClient") {
    check(
      w.clients.some((c) => c.id === p.id),
      "Client not found.",
    );
    check(
      !w.invoices.some((i) => i.client === p.id),
      "Keep this client while they have associated invoices.",
    );
    w.clients = w.clients.filter((c) => c.id !== p.id);
    log(w, "Client removed");
  } else if (action === "settings") {
    check(typeof p.zone === "string" && p.zone.length <= 80);
    if (typeof p.notifications === "boolean") w.notifications = p.notifications;
    if (p.business !== undefined)
      w.business = p.business ? clean(p.business) : "";

    today(p.zone);
    check(Number.isInteger(p.hour) && p.hour >= 0 && p.hour < 24);
    w.zone = p.zone;
    w.sender = clean(p.sender, 80);
    w.instructions = clean(p.instructions, 500);
    w.hour = p.hour;
    w.paused = !!p.paused;
    log(w, w.paused ? "All reminders paused" : "Reminder preferences updated");
  } else if (action === "template") {
    check(pro, "Custom schedules and templates require Pro.");
    if (p.key === -1) {
      check(w.reminders.length < 15, "Use up to 15 reminder stages.");
      const key = Math.max(...w.reminders.map((s) => s.key)) + 1;
      w.reminders.push({ key, name: clean(p.name, 60) });
      p = { ...p, key };
    }
    const s = w.reminders.find((s) => s.key === p.key);
    check(
      s && Number.isInteger(p.offset) && Math.abs(p.offset) <= 90,
      "Use an offset between −90 and 90 days.",
    );
    check(
      !p.enabled ||
        !w.reminders.some(
          (t) => t.enabled && t.key !== p.key && t.offset === p.offset,
        ),
      "Another reminder already uses this day.",
    );
    check(
      typeof p.body === "string" && p.body.trim() && p.body.length <= 4000,
      "Enter a message of up to 4,000 characters.",
    );
    Object.assign(s, {
      body: p.body,
      subject: clean(p.subject, 200),
      offset: p.offset,
      enabled: !!p.enabled,
    });
    log(w, s.name + " updated");
  } else if (action === "promise") {
    const i = w.invoices.find((item) => item.id === p.id);
    check(i && active(i), "Choose an open invoice.");
    if (p.until === null) {
      delete i.promise;
      log(w, "Payment promise cleared", i.number);
    } else {
      check(pro, "Tracking promised payments requires Pro.");
      check(
        typeof p.until === "string" &&
          /^20\d\d-\d\d-\d\d$/.test(p.until) &&
          p.until >= day &&
          shift(p.until, 0) === p.until,
        "Choose today or a future date.",
      );
      i.promise = p.until;
      log(
        w,
        "Payment promised by " +
          dateLabel(p.until) +
          " · reminders on hold through that date",
        i.number,
      );
    }
  } else if (action === "state") {
    let i = w.invoices.find((i) => i.id === p.id);
    check(i && ["Paid", "Cancelled", "Open", "Draft"].includes(p.state));
    if (i.state === p.state) return w;
    delete i.promise;
    i.state = p.state;
    i.paid = p.state === "Paid" ? day : null;
    if (active(i)) i.start = day;
    log(
      w,
      active(i)
        ? "Invoice activated"
        : "Marked " + p.state.toLowerCase() + " · reminders stopped",
      i.number,
    );
  } else if (action === "invoice" || action === "import") {
    const rows = action === "import" ? p.rows : [p];
    check(
      Array.isArray(rows) && rows.length >= 1 && rows.length <= 500,
      "Import 1–500 rows at a time.",
    );
    if (action === "import")
      check(
        pro && !rows.some((r) => r.id || r.pdf),
        "CSV imports require Pro.",
      );
    for (const r of rows) {
      const old = r.id ? w.invoices.find((i) => i.id === r.id) : null;
      check(
        !r.id || (old && (active(old) || old.state === "Draft")),
        "Only open invoices and drafts can be edited.",
      );
      const number = clean(r.number, 60);
      check(
        !w.invoices.some(
          (i) =>
            i.id !== r.id && i.number.toLowerCase() === number.toLowerCase(),
        ),
        "Duplicate invoice " + number,
      );
      check(
        /^\d{1,10}(\.\d{1,2})?$/.test(String(r.amount)) &&
          Number(r.amount) > 0 &&
          currencies.includes(r.currency),
        "Check amount and currency for " + number,
      );
      for (const d of [r.issue, r.due])
        check(
          /^20\d\d-\d\d-\d\d$/.test(d) && shift(d, 0) === d,
          "Use valid YYYY-MM-DD dates for " + number,
        );
      check(r.issue <= r.due, "The due date must be on or after issue.");
      const pdf = r.pdf === undefined ? old?.pdf : r.pdf;
      if (pdf)
        check(
          (pro || old?.pdf === pdf) &&
            typeof pdf === "string" &&
            pdf.length <= 2800000 &&
            /^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(pdf),
          "Attach a PDF under 2 MB with Pro.",
        );
      const i = {
        id: old?.id || id(),
        number,
        amount: Math.round(Number(r.amount) * 100),
        currency: r.currency,
        client: client(w, { name: r.name, email: r.email, company: r.company }),
        issue: r.issue,
        due: r.due,
        pdf: pdf || null,
        state: r.state === "Draft" ? "Draft" : "Open",
        start: old?.state === "Open" && old.due === r.due ? old.start : day,
        done: old?.done || [],
      };
      if (old) {
        if (old.client !== i.client || old.due !== i.due || !active(i))
          delete old.promise;
        Object.assign(old, i);
      } else w.invoices.unshift(i);
      const next = schedule(w, i)[0];
      log(
        w,
        (old
          ? "Invoice updated"
          : active(i)
            ? "Invoice added"
            : "Draft saved") +
          (next ? " · reminder scheduled for " + dateLabel(next.date) : ""),
        number,
      );
    }
  } else throw Error("Unknown operation");
  const count = (x) => x.invoices.filter(active).length;
  check(
    pro || count(w) <= Math.max(freeLimit, count(source)),
    "Free includes three active invoices. Close one or upgrade to Pro.",
  );
  return w;
}
export const headers = "number,name,email,amount,currency,issue,due";
export function parseCSV(input) {
  const rows = [];
  let row = [],
    value = "",
    quoted = false;
  const text = input.replace(/^\uFEFF/, "") + "\n";
  for (let j = 0; j < text.length; j++) {
    const c = text[j];
    if (c === '"' && quoted && text[j + 1] === '"') {
      value += '"';
      j++;
    } else if (c === '"') quoted = !quoted;
    else if (!quoted && (c === "," || c === "\n")) {
      row.push(value.trim());
      value = "";
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else value += c;
  }
  check(
    !quoted && rows.shift()?.join(",").toLowerCase() === headers,
    "Use the headers in the sample CSV.",
  );
  return rows.map((r, index) => {
    check(r.length === 7, "Check CSV row " + (index + 2));
    return Object.fromEntries(headers.split(",").map((h, j) => [h, r[j]]));
  });
}
export function sample() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
    d = today(zone);
  let w = createWorkspace("Alex Morgan", zone, "Pro");
  const names = [
    "Orbit Studio",
    "Layers Design",
    "Forma Labs",
    "Northstar",
    "Acme Inc.",
    "Capsule",
    "Sisyphus",
    "Bolt Studio",
    "Quotient",
    "Catalog",
    "Luminous",
    "FocalPoint",
  ];
  [
    2400, 1850, 3200, 1200, 950, 2200, 3400, 3060, 1280, 1560, 1850, 1500,
  ].forEach((a, j) => {
    w = update(w, "invoice", {
      name: names[j],
      email: "billing@client" + j + ".example",
      number: "INV-" + (1031 + j),
      issue: shift(d, -28),
      due: shift(d, [-12, -8, -2, 0, 1, 6, 14, 11, -4, -3, 3, 8][j]),
      currency: "USD",
      amount: a,
    });
    if (j < 2 || j === 5 || j === 6)
      w = update(w, "state", { id: w.invoices[0].id, state: "Paid" });
  });
  return w;
}
