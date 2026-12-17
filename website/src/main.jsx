import React, { useState as use, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  FileText,
  LayoutDashboard,
  Mail,
  Menu,
  Play,
  Plus,
  Users,
  Settings,
  Bell,
  History,
  Search,
  X,
  Upload,
  Download,
  LogOut,
  CalendarDays,
  PenLine,
  MoreHorizontal,
  Paperclip,
  Wallet,
  Inbox,
} from "lucide-react";
import {
  active,
  today,
  dateLabel,
  shift,
  status,
  money,
  schedule,
  compose,
  createWorkspace,
  sample,
  update,
  currencies,
  headers,
  parseCSV,
  stageLabel,
  tokens,
} from "../../shared/model.js";
import { Billing, Usage } from "./Billing.jsx";
import {
  FollowUp,
  PromiseForm,
  MailActions,
  manualStage,
} from "./FollowUp.jsx";
import { scheduledInvoices } from "../../shared/model.js";
import { isPeriod, prices, freeLimit } from "../../shared/plans.js";
import mark from "../../brand/mark.svg";
import plane from "../../brand/plane.svg";
import "./style.css";
import "./premium.css";
import { useFlight, ThemeSwitch, useEntry, faqToggle } from "./motion.jsx";
import { Info, pages } from "./pages.jsx";
import {
  FileCheck,
  CalendarClock,
  MessageSquare,
  ChartNoAxesCombined,
  CalendarCheck,
  FileSpreadsheet,
} from "lucide-react";
const local = location.protocol === "file:" || window.PAYNUDGE_LOCAL;
const routeNow = () =>
  location.hash.slice(1) ||
  (local
    ? "home"
    : location.pathname
        ?.split("/")
        .filter(Boolean)
        .pop()
        ?.replace(/^index.html$/, "home")) ||
  "home";
const link = (h) => {
  if (local) {
    location.hash = h;
    return;
  }
  const path = h === "home" ? "/" : "/" + h;
  if (path !== location.pathname || location.hash)
    history.pushState(null, "", path);
  window.dispatchEvent(new Event("pn-route"));
};

const Logo = () => (
  <a className="logo" href="#home">
    <img src={mark} alt="" />
    PayNudge
  </a>
);
const Btn = ({ children, kind = "", ...props }) => (
  <button className={"btn " + kind} {...props}>
    {children}
  </button>
);
function Art() {
  const trails = [
    "M-20 339 C 86 382 194 317 159 276 C117 226 42 369 243 233",
    "M1490 423 C1382 474 1207 440 1254 361 C1296 292 1388 459 1150 395 Q1096 376 1175 309",
  ];
  return (
    <div className="art" aria-hidden="true">
      <svg viewBox="0 0 1440 630" preserveAspectRatio="none">
        <defs>
          {trails.map((d, i) => (
            <mask
              key={i}
              id={"trail" + i}
              maskUnits="userSpaceOnUse"
              x="-100"
              width="1700"
              y="0"
              height="630"
            >
              <path
                className="trail-mask"
                d={d}
                fill="none"
                stroke="white"
                strokeWidth="9"
              />
            </mask>
          ))}
        </defs>
        <g
          fill="none"
          stroke="#9173f6"
          strokeWidth="1.8"
          strokeDasharray="6 8"
          strokeLinecap="round"
        >
          <path
            mask="url(#trail0)"
            d="M-20 339 C 86 382 194 317 159 276 C117 226 42 369 243 233"
          />
          <path
            mask="url(#trail1)"
            d="M1490 423 C1382 474 1207 440 1254 361 C1296 292 1388 459 1150 395 Q1096 376 1175 309"
          />
        </g>
        {[
          [1060, 164, 10],
          [1123, 273, 6],
          [1314, 139, 5],
          [353, 306, 8],
          [176, 163, 6],
          [268, 391, 4],
          [1043, 360, 4],
        ].map(([x, y, z]) => (
          <path
            key={x}
            transform={"translate(" + x + " " + y + ") scale(" + z + ")"}
            fill="#8763ff"
            d="M0 -1.35 Q.11 -.12 1 0 Q.11 .12 0 1.35 Q-.11 .12 -1 0 Q-.11 -.12 0 -1.35"
          />
        ))}
      </svg>
      <img className="leftplane" src={plane} alt="" />
      <img className="rightplane" src={plane} alt="" />
    </div>
  );
}
function Marketing({ open, start, user }) {
  const scene = useFlight();

  const [demo] = use(sample);
  const [menu, setMenu] = use(false),
    [annual, setAnnual] = use(false),
    [step, setStep] = use(0);
  useEntry(step, ".example .paper");
  useEntry(annual, ".plans article:last-child strong");
  const steps = [
    [
      "Add an invoice",
      "Enter the client, balance and due date. On Pro, you can also import a CSV and attach the invoice PDF.",
    ],
    [
      "Set your reminders",
      "Start with five ready-to-use emails. Choose a delivery time and preview exactly what your client will read.",
    ],
    [
      "Let PayNudge follow up",
      "Your scheduled email goes out with the invoice number, balance, due date and payment instructions.",
    ],
    [
      "Record the payment",
      "Record the payment once. PayNudge stops future reminders and updates the client’s balance.",
    ],
  ];
  return (
    <div className="site" ref={scene} id="home">
      <div className="sky" />
      <Art />
      <header>
        <Logo />
        <nav className={menu ? "expanded" : ""} onClick={() => setMenu(false)}>
          {["Home", "How it works", "Features", "Pricing", "FAQ"].map(
            (l, i) => (
              <a
                key={l}
                href={"#" + ["home", "how", "features", "pricing", "faq"][i]}
              >
                {l}
              </a>
            ),
          )}
          <a className="mobilelogin" href="#login">
            Log in
          </a>
        </nav>
        <div className="flex">
          <ThemeSwitch />
          {!user && (
            <a className="login" href="#login">
              Log in
            </a>
          )}
          <Btn
            kind="black"
            onClick={() => (user ? link("dashboard") : start())}
          >
            {user ? "Dashboard" : "Sign up"} <ArrowUpRight />
          </Btn>
          <button
            className="burger"
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            aria-label="Menu"
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <section className="hero">
        <h1>
          <span>Get paid.</span>
          <br />
          <em>Without chasing.</em>
        </h1>
        <p>
          PayNudge tracks unpaid invoices and sends friendly
          <br className="wide" /> payment reminders, so you don’t have to.
        </p>
        <div className="actions">
          <Btn onClick={start}>
            Start for free <ArrowRight />
          </Btn>
          <Btn kind="light" onClick={() => open("dashboard")}>
            <Play size={16} fill="currentColor" /> Explore the product
          </Btn>
        </div>
        <small>
          Free for 3 active invoices <b>·</b> No credit card required
        </small>
      </section>
      <div className="frame" aria-label="Interactive dashboard preview">
        <div className="preview">
          <Workspace
            w={demo}
            preview
            open={open}
            modal={(m) => open(m.type === "new" ? "new" : "invoices")}
            act={() => open("dashboard")}
            leave={() => open("dashboard")}
          />
        </div>
      </div>
      <div className="below">
        <section id="how">
          <div className="kicker">How it works</div>
          <h2>
            From sent to <em>settled.</em>
          </h2>
          <div className="how">
            <div>
              {steps.map(([title, body], i) => (
                <button
                  key={title}
                  aria-pressed={step === i}
                  className={"step " + (step === i ? "selected" : "")}
                  onClick={() => setStep(i)}
                >
                  <span>0{i + 1}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="example">
              <div key={step} className="paper">
                <div className="row">
                  <Logo />
                  {step === 3 ? <CheckCircle2 color="green" /> : <Mail />}
                </div>
                {step === 1 ? (
                  <div className="rail">
                    {demo.reminders.map((s) => (
                      <div key={s.key}>
                        <span />
                        <strong>{s.name}</strong>
                        <small>{stageLabel(s.offset)}</small>
                      </div>
                    ))}
                  </div>
                ) : step === 2 ? (
                  <>
                    <h3>Upcoming payment for INV-1042</h3>
                    <p>Hi FocalPoint,</p>
                    <p>
                      Just a quick reminder that invoice INV-1042 for $1,500 is
                      due on {dateLabel(demo.invoices[0].due)}.
                    </p>
                    <p>
                      Best,
                      <br />
                      Alex Morgan
                    </p>
                  </>
                ) : (
                  <>
                    <div className="row">
                      <h3>INV-1042</h3>
                      <Tag value={step === 0 ? "Upcoming" : "Paid"} />
                    </div>
                    <p>FocalPoint</p>
                    <h2>{step === 0 ? "$1,500" : "$0"}</h2>
                    <p>
                      {step === 0
                        ? "Due " + dateLabel(demo.invoices[0].due)
                        : "Balance remaining · Reminders stopped"}
                    </p>
                  </>
                )}
                <Btn kind="soft" onClick={() => setStep((step + 1) % 4)}>
                  {
                    [
                      "Set schedule",
                      "Preview email",
                      "Mark as paid",
                      "Start over",
                    ][step]
                  }{" "}
                  <ArrowRight />
                </Btn>
              </div>
            </div>
          </div>
        </section>
        <section id="features">
          <div className="kicker">Features</div>
          <h2>
            Keep your invoicing tools.
            <br />
            <em>Leave the follow-up to us.</em>
          </h2>
          <div className="features">
            {[
              [
                FileText,
                "Organize invoices",
                "Track due dates, attach the original PDF and import existing invoices by CSV.",
                "invoices",
              ],
              [
                Users,
                "Keep clients together",
                "See every invoice and outstanding balance for each client, grouped by currency.",
                "clients",
              ],
              [
                CalendarClock,
                "Schedule reminders",
                "Automate the first heads-up, due date email and overdue follow-ups in your time zone.",
                "reminders",
              ],
              [
                MessageSquare,
                "Write in your voice",
                "Personalize each email template with the client, amount and your payment instructions.",
                "reminders",
              ],
              [
                FileCheck,
                "Stop when paid",
                "Record a payment once to update the balance and cancel future reminders.",
                "invoices",
              ],
              [
                ChartNoAxesCombined,
                "Know what’s due",
                "Check outstanding balances, overdue amounts and collections this month at a glance.",
                "dashboard",
              ],
            ].map(([Icon, t, d, page]) => (
              <button key={t} onClick={() => open(page)}>
                <Icon />
                <h3>
                  {t} <ArrowUpRight />
                </h3>
                <p>{d}</p>
              </button>
            ))}
          </div>
        </section>
        <section id="why">
          <div className="kicker">Why PayNudge?</div>
          <h2>
            Your invoice is sent.
            <br />
            <em>So is the follow-up.</em>
          </h2>
          <p>
            Keep the software you already use to create invoices. PayNudge
            handles the part that comes next, from a friendly reminder to a
            clear record of every follow-up.
          </p>
          <div className="routeLine">
            {[
              "Invoice added",
              "Reminder scheduled",
              "Email sent",
              "Payment recorded",
            ].map((label, i) => (
              <span key={label}>
                <CheckCircle2 />
                {label}
              </span>
            ))}
          </div>
        </section>
        <section id="pricing">
          <div className="kicker">Pricing</div>
          <h2>
            Simple pricing. <em>One workspace.</em>
          </h2>
          <div className="tabs">
            {["Monthly", "Yearly · save $5"].map((v, i) => (
              <button
                key={v}
                aria-pressed={annual === !!i}
                className={annual === !!i ? "chosen" : ""}
                onClick={() => setAnnual(!!i)}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="plans">
            {["Free", "Pro"].map((p, i) => (
              <article key={p}>
                <div className="row">
                  <h3>{p}</h3>
                  {!!i && <span className="featured">Full automation</span>}
                </div>
                <div className="cost">
                  <strong>
                    {i ? prices[annual ? "year" : "month"].display : "$0"}
                  </strong>{" "}
                  / {i && annual ? "year" : "month"}
                </div>
                <small>
                  {i
                    ? "$25 annually saves $5 compared with 12 monthly payments."
                    : "No card required. Upgrade when you need more."}
                </small>
                {(i
                  ? [
                      "Unlimited active invoices, fair use applies",
                      "Custom reminder schedules and templates",
                      "CSV imports and PDF attachments",
                      "Hold reminders for promised payments",
                      "Dashboard analytics and activity history",
                      "Automated email reminders",
                    ]
                  : [
                      "3 active invoices",
                      "Basic five-email schedule",
                      "Client directory and payment tracking",
                      "Standard templates",
                      "Dashboard and activity history",
                    ]
                ).map((t) => (
                  <p key={t}>
                    <Check />
                    {t}
                  </p>
                ))}
                <Btn
                  kind={i ? "" : "black"}
                  onClick={() =>
                    start(i ? (annual ? "year" : "month") : "free")
                  }
                >
                  {i ? "Choose Pro" : "Start for free"} <ArrowRight />
                </Btn>
              </article>
            ))}
          </div>
        </section>
        <section id="faq">
          <h2>
            Questions, <em>answered.</em>
          </h2>
          {[
            [
              "Do I need to change how I invoice?",
              "No. Create your invoice as usual, then add its details to PayNudge.",
            ],
            [
              "When are reminders sent?",
              "By default, at 9 am in your workspace time zone, three days before the due date, on the day, and 3, 7 and 14 days later. Past dates are skipped.",
            ],
            [
              "Does PayNudge collect the payment?",
              "Your client pays you directly using your existing payment instructions. Mark the invoice paid to stop future reminders.",
            ],
            [
              "Can I change or cancel my plan?",
              "Open Settings and choose Manage billing to update your subscription or cancel renewal. Your client payments remain separate.",
            ],
            [
              "Can I try it without an account?",
              "Yes. Try the live demo with sample clients and invoices. Demo reminders never leave your device.",
            ],
          ].map(([q, a]) => (
            <details key={q} onToggle={faqToggle}>
              <summary>
                {q}
                <Plus />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
        <section className="lastCall">
          <img src={plane} alt="" className="lastPlane" />
          <h2>
            Get paid.
            <br />
            <em>Without chasing.</em>
          </h2>
          <div className="finalActions">
            <Btn onClick={start}>
              Start for free <ArrowRight />
            </Btn>
          </div>
        </section>
        <footer>
          <Logo />
          <nav>
            {[
              ["features", "Features"],
              ["pricing", "Pricing"],
              ["contact", "Contact"],
              ["privacy", "Privacy policy"],
              ["terms", "Terms"],
              ["home", "Back to top ↑"],
            ].map(([h, l]) => (
              <a key={h} href={"#" + h}>
                {l}
              </a>
            ))}
          </nav>
        </footer>
      </div>
    </div>
  );
}
const nav = [
  ["dashboard", "Overview", LayoutDashboard],
  ["invoices", "Invoices", FileText],
  ["clients", "Clients", Users],
  ["reminders", "Reminders", Bell],
  ["activity", "Activity", History],
  ["settings", "Settings", Settings],
];
const Tag = ({ value }) => <span className={"tag " + value}>{value}</span>;
const Empty = ({ children }) => (
  <div className="empty">
    <Inbox />
    {children}
  </div>
);
function avatar(c) {
  return (
    <span className={"avatar a" + (c.name.charCodeAt(0) % 5)}>
      {c.name[0].toUpperCase()}
    </span>
  );
}
function balances(items) {
  return (
    [...new Set(items.map((i) => i.currency))]
      .map((c) =>
        money(
          items
            .filter((i) => i.currency === c)
            .reduce((n, i) => n + i.amount, 0),
          c,
        ),
      )
      .join(" · ") || "—"
  );
}
function Workspace({
  w,
  preview = false,
  open,
  modal,
  act,
  leave,
  page = "dashboard",
  demo,
  account,
  error,
}) {
  useEntry(
    page,
    preview
      ? ".never-animate"
      : ".workspace main>.top,.workspace main>.stats,.workspace main>.box",
  );
  const scheduled = scheduledInvoices(w);
  const day = today(w.zone),
    clients = w.clients,
    invoices = w.invoices,
    client = (i) => clients.find((c) => c.id === i.client);
  const [query, Q] = use(""),
    [filter, F] = use("All"),
    [currency, C] = use(""),
    [more, M] = use(false);
  const options = [...new Set(invoices.map((i) => i.currency))];
  const unit = options.includes(currency) ? currency : options[0] || "USD";
  const match = (i) => status(i, day);
  const records = invoices.filter((i) => unit === i.currency);
  const stats = [
    ["Outstanding", Wallet, "purple", active],
    ["Overdue", Clock3, "red", (i) => match(i) === "Overdue"],
    [
      "Due soon",
      CalendarDays,
      "orange",
      (i) => active(i) && i.due >= day && i.due <= shift(day, 7),
    ],
    [
      "Collected",
      CheckCircle2,
      "green",
      (i) => i.state === "Paid" && i.paid?.slice(0, 7) === day.slice(0, 7),
    ],
  ];
  function table(items) {
    return (
      <div className="table">
        {items.length ? (
          <>
            <div className="tr th">
              <span>Client</span>
              <span>Invoice</span>
              <span>Due date</span>
              <span>Amount</span>
              <span>Status</span>
              <span />
            </div>
            {items.map((i) => (
              <button
                className="tr"
                key={i.id}
                onClick={() => modal({ type: "detail", i })}
              >
                <span className="client">
                  {avatar(client(i))}
                  <span>
                    {client(i).name}
                    <small>{i.number}</small>
                  </span>
                </span>
                <span>{i.number}</span>
                <span>
                  {dateLabel(i.due).replace(", " + day.slice(0, 4), "")}
                </span>
                <strong>{money(i.amount, i.currency)}</strong>
                <span>
                  <Tag value={match(i)} />
                </span>
                <ChevronRight />
              </button>
            ))}
          </>
        ) : (
          <Empty>No invoices here yet.</Empty>
        )}
      </div>
    );
  }
  const search = (
    <div className="search">
      <Search />
      <input
        type="search"
        placeholder={"Search " + page}
        aria-label="Search"
        value={query}
        onChange={(e) => Q(e.target.value)}
      />
    </div>
  );
  const matches = (s) => s.toLowerCase().includes(query.trim().toLowerCase());
  const add = () => modal({ type: "new" });
  return (
    <div className={"workspace " + (more ? "more" : "")}>
      <aside>
        <Logo />
        <div className="navlist">
          {nav.map(([key, label, Icon]) => (
            <button
              key={key}
              className={page === key ? "current" : ""}
              onClick={() => {
                M(false);
                open(key);
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
          <button className="moreBtn" onClick={() => M(!more)}>
            <MoreHorizontal />
            More
          </button>
        </div>
        <div className="account">
          <button className="client" onClick={() => open("settings")}>
            <span className="avatar">{w.sender[0]}</span>
            <span>
              {w.sender}
              <small>
                {demo ? "Demo" : local ? "On this device" : w.plan + " plan"}
              </small>
            </span>
          </button>
          <button title={local ? "Home" : "Sign out"} onClick={leave}>
            <LogOut />
          </button>
        </div>
      </aside>
      <main>
        {!preview && (
          <div className="mobiletop row">
            <Logo />
            <ThemeSwitch />
            <button onClick={leave}>
              {demo ? "Exit demo" : local ? "Home" : "Log out"}
            </button>
          </div>
        )}
        {!preview && (demo || !w.mailReady || w.paused) && (
          <div className="notice row">
            <span>
              {demo
                ? "Demo workspace · No emails will be sent"
                : w.paused
                  ? "Reminders paused"
                  : local
                    ? "On this device · Automatic emails are off"
                    : w.accountMail
                      ? "Verify your email to start automatic reminders"
                      : "Automatic email is off · Prepare drafts manually"}
            </span>
            {demo && (
              <button onClick={() => link("register")}>
                {local ? "Start on device" : "Start free"} →
              </button>
            )}
            {!demo && !local && w.accountMail && !w.verified && (
              <button onClick={() => link("verify")}>Verify email →</button>
            )}
            {!demo && w.paused && (
              <button onClick={() => open("settings")}>Settings →</button>
            )}
          </div>
        )}
        <div className="top row">
          <h2>{nav.find((n) => n[0] === page)?.[1]}</h2>
          <div className="flex">
            {!preview && (
              <div className="desktopTheme">
                <ThemeSwitch />
              </div>
            )}
            {page === "dashboard" && options.length > 1 && (
              <select
                aria-label="Currency"
                value={unit}
                onChange={(e) => C(e.target.value)}
              >
                {options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            )}
            {page === "reminders" && w.plan === "Pro" && (
              <Btn
                onClick={() =>
                  modal({
                    type: "template",
                    s: {
                      ...w.reminders[0],
                      key: -1,
                      offset: 21,
                      name: "Custom reminder",
                      subject: "Following up on {{invoice}}",
                      body: w.reminders[3].body,
                    },
                  })
                }
              >
                <Plus />
                Add stage
              </Btn>
            )}
            {page === "invoices" && (
              <Btn kind="light" onClick={() => modal({ type: "import" })}>
                <Upload />
                Import
              </Btn>
            )}
            {page === "clients" ? (
              <Btn onClick={() => modal({ type: "client" })}>
                <Plus />
                Add client
              </Btn>
            ) : (
              ["dashboard", "invoices"].includes(page) && (
                <>
                  <button
                    className="icon"
                    aria-label="Activity"
                    onClick={() => open("activity")}
                  >
                    <Bell />
                  </button>
                  <Btn onClick={add}>
                    <Plus />
                    Add invoice
                  </Btn>
                </>
              )
            )}
          </div>
        </div>
        {error && <p className="err">{error}</p>}
        {!preview &&
          !demo &&
          !local &&
          ["dashboard", "invoices", "reminders"].includes(page) &&
          w.plan === "Free" && <Usage w={w} upgrade={() => open("settings")} />}
        {page === "dashboard" && (
          <>
            <div className="stats">
              {stats.map(([label, Icon, color, test], index) => {
                const group = records.filter(test),
                  sum = group.reduce((n, i) => n + i.amount, 0);
                return (
                  <button
                    key={label}
                    className={"stat " + color}
                    onClick={() =>
                      modal({
                        type: "group",
                        items: group,
                        title: label,
                        table,
                      })
                    }
                  >
                    <div>
                      <i>
                        <Icon />
                      </i>
                      {label}
                    </div>
                    <strong>{money(sum, unit)}</strong>
                    <small>
                      {index === 3
                        ? "This month"
                        : group.length +
                          " invoice" +
                          (group.length === 1 ? "" : "s") +
                          (index === 2 ? " · 7 days" : "")}
                    </small>
                    {preview && (
                      <svg className="spark" viewBox="0 0 84 34">
                        <defs>
                          <linearGradient
                            id={color}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop stopColor="currentColor" stopOpacity=".2" />
                            <stop
                              offset="1"
                              stopColor="currentColor"
                              stopOpacity="0"
                            />
                          </linearGradient>
                        </defs>
                        <path
                          d={
                            [
                              "M0 27 Q6 20 10 23 T20 21 T31 17 T44 14 T56 13 T68 9 T84 4",
                              "M0 25 Q9 27 15 19 T29 18 T43 12 T60 17 T74 11 T84 8",
                              "M0 27 Q9 28 16 20 T28 21 T40 15 T55 13 T70 11 T84 6",
                              "M0 30 Q9 21 17 25 T31 22 T44 16 T55 14 T68 8 T84 2",
                            ][index] + " V34 H0"
                          }
                          fill={"url(#" + color + ")"}
                        />
                        <path
                          d={
                            [
                              "M0 27 Q6 20 10 23 T20 21 T31 17 T44 14 T56 13 T68 9 T84 4",
                              "M0 25 Q9 27 15 19 T29 18 T43 12 T60 17 T74 11 T84 8",
                              "M0 27 Q9 28 16 20 T28 21 T40 15 T55 13 T70 11 T84 6",
                              "M0 30 Q9 21 17 25 T31 22 T44 16 T55 14 T68 8 T84 2",
                            ][index]
                          }
                          stroke="currentColor"
                          strokeWidth="2"
                          fill="none"
                        />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
            {!preview && <FollowUp {...{ w, day, modal }} />}
            <div className="box">
              <div className="row boxhead">
                <h3>Recent invoices</h3>
                <button className="text" onClick={() => open("invoices")}>
                  View all <ArrowRight />
                </button>
              </div>
              {table(records.slice(0, 5))}
            </div>
            <div className="box">
              <div className="row boxhead">
                <h3>Recent activity</h3>
                <button className="text" onClick={() => open("activity")}>
                  View all <ArrowRight />
                </button>
              </div>
              <Activity items={w.activity.slice(0, 3)} />
            </div>
          </>
        )}
        {page === "invoices" && (
          <>
            <div className="row filters">
              {search}
              <select
                aria-label="Status"
                value={filter}
                onChange={(e) => F(e.target.value)}
              >
                {[
                  "All",
                  "Draft",
                  "Upcoming",
                  "Due",
                  "Overdue",
                  "Paid",
                  "Cancelled",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="box">
              {table(
                invoices.filter(
                  (i) =>
                    (filter === "All" || filter === match(i)) &&
                    matches(
                      i.number + " " + client(i).name + " " + client(i).email,
                    ),
                ),
              )}
            </div>
          </>
        )}
        {page === "clients" && (
          <>
            {search}
            <div className="box">
              {clients
                .filter((c) => matches([c.name, c.company, c.email].join(" ")))
                .map((c) => (
                  <button
                    className="row list"
                    key={c.id}
                    onClick={() => modal({ type: "profile", c, table })}
                  >
                    <span className="client">
                      {avatar(c)}
                      <span>
                        {c.name}
                        <small>{c.company || c.email}</small>
                      </span>
                    </span>
                    <span>
                      {balances(
                        invoices.filter((i) => active(i) && i.client === c.id),
                      )}
                      <small>Outstanding</small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
              {!clients.some((c) =>
                matches([c.name, c.company, c.email].join(" ")),
              ) && <Empty>No clients found.</Empty>}
            </div>
          </>
        )}
        {page === "activity" && (
          <div className="box">
            <Activity items={w.activity} />
          </div>
        )}
        {page === "reminders" && (
          <>
            <div className="row">
              <p>
                Scheduled at {String(w.hour).padStart(2, "0")}:00 · {w.zone}
              </p>
              <button className="text" onClick={() => open("settings")}>
                Change
              </button>
            </div>
            <div className="box">
              {[...w.reminders]
                .sort((a, b) => a.offset - b.offset)
                .map((s) => (
                  <button
                    key={s.key}
                    className="row list"
                    onClick={() => modal({ type: "template", s })}
                  >
                    <span className="avatar">
                      <Mail />
                    </span>
                    <span>
                      {s.name}
                      <small>{stageLabel(s.offset)}</small>
                    </span>
                    <Tag
                      value={s.enabled && !w.paused ? "Enabled" : "Paused"}
                    />
                    <ChevronRight />
                  </button>
                ))}
            </div>
            <div className="box">
              <h3 className="boxhead">Next reminders</h3>
              {scheduled.some((i) =>
                schedule(w, i).some((s) => s.date >= day),
              ) ? (
                scheduled
                  .flatMap((i) =>
                    schedule(w, i)
                      .filter((s) => s.date >= day)
                      .slice(0, 1)
                      .map((s) => ({ i, s })),
                  )
                  .sort((a, b) => a.s.date.localeCompare(b.s.date))
                  .map(({ i, s }) => (
                    <button
                      key={i.id}
                      className="row list"
                      onClick={() => modal({ type: "mail", i, s })}
                    >
                      <span>
                        {client(i).name}
                        <small>{i.number}</small>
                      </span>
                      <span>{dateLabel(s.date)}</span>
                      <ChevronRight />
                    </button>
                  ))
              ) : (
                <Empty>No upcoming reminders.</Empty>
              )}
            </div>
          </>
        )}
        {page === "settings" && (
          <>
            {!demo && !local && <Billing {...{ w, act, ...account }} />}
            <Preferences {...{ w, act, modal, demo, leave }} />
          </>
        )}
      </main>
    </div>
  );
}
function Activity({ items }) {
  return items.length ? (
    items.map((a, j) => (
      <details className="event" key={j} name="log">
        <summary>
          <History />
          <span>
            {a.message}
            <small>
              {a.invoice} · {new Date(a.at).toLocaleString()}
            </small>
          </span>
          {a.details && <ChevronDown />}
        </summary>
        {a.details && <Letter msg={a.details} />}
      </details>
    ))
  ) : (
    <Empty>Invoice changes and reminders will appear here.</Empty>
  );
}
function Letter({ msg }) {
  const [copy, setCopy] = use("");
  async function copyText() {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopy("Copied");
    } catch {
      setCopy("Select the message to copy it.");
    }
  }
  return (
    <div className="letter">
      <small>To {msg.to}</small>
      <h3>{msg.subject}</h3>
      <div style={{ userSelect: "text" }}>{msg.text}</div>
      <button type="button" className="text" onClick={copyText}>
        {copy || "Copy message"}
      </button>
    </div>
  );
}
const values = (e) => Object.fromEntries(new FormData(e.currentTarget));
const Field = ({ label, ...props }) => (
  <label>
    {label}
    <input required {...props} />
  </label>
);
function Preferences({ w, act, modal, demo, leave }) {
  return (
    <>
      <form
        className="box form"
        onSubmit={(e) => {
          e.preventDefault();
          const p = values(e);
          act("settings", { ...p, hour: +p.hour, paused: !!p.paused });
        }}
      >
        <h3>Sender & delivery</h3>
        <Field
          name="sender"
          defaultValue={w.sender}
          label="Sender name"
          maxLength={80}
        />
        {(!local || demo) && (
          <small>Reply address · {w.email || "alex@example.com"}</small>
        )}
        <Field
          name="instructions"
          label="Payment instructions"
          defaultValue={w.instructions}
          maxLength={500}
        />
        <div className="pair">
          <label>
            Time zone
            <select name="zone" defaultValue={w.zone}>
              {[
                ...new Set([
                  w.zone,
                  "UTC",
                  ...(Intl.supportedValuesOf?.("timeZone") || []),
                ]),
              ].map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <label>
            Delivery hour
            <select name="hour" defaultValue={w.hour}>
              {Array.from({ length: 24 }, (_, n) => (
                <option key={n} value={n}>
                  {String(n).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="check">
          <input type="checkbox" name="paused" defaultChecked={w.paused} />{" "}
          Pause all reminders
        </label>
        <Btn>Save changes</Btn>
      </form>
      {!local && !demo && (
        <section className="box form">
          <h3>Account security</h3>
          {!w.accountMail ? (
            <p>
              Verification and password reset are unavailable while email is
              off.
            </p>
          ) : w.verified ? (
            <p>Verified · {w.email}</p>
          ) : (
            <a className="text" href="#verify">
              Verify email to activate reminders
            </a>
          )}
          {w.accountMail && (
            <a className="text" href="#forgot">
              Reset password
            </a>
          )}
        </section>
      )}
      <section className="box form">
        {local && !demo && (
          <>
            <h3>Device workspace</h3>
            <p>
              Only this device has a copy of your workspace. Clearing local
              storage also clears your data.
            </p>
          </>
        )}
        {demo && <p>Sample data is saved on this device.</p>}
        {demo && (
          <Btn kind="light" onClick={() => modal({ type: "reset" })}>
            Reset sample data
          </Btn>
        )}
        <Btn kind="black" onClick={leave}>
          {demo ? "Exit demo" : local ? "Home" : "Log out"}
        </Btn>
      </section>
    </>
  );
}
const titles = {
  queue: "All follow-ups",
  new: "Add invoice",
  edit: "Edit invoice",
  import: "Import invoices",
  client: "Add client",
  template: "Reminder template",
  mail: "Email preview",
  reset: "Reset demo?",
  detail: "Invoice",
  profile: "Client",
};
function Dialog({ m, w, act, modal, error, busy }) {
  const { type, i, c, s, table } = m,
    day = today(w.zone),
    pro = w.plan === "Pro";
  const [contact, set] = use(
      i ? w.clients.find((c) => c.id === i.client) : null,
    ),
    [err, E] = use(""),
    [draft, D] = use(s),
    [preview, V] = use(false),
    [pdf, P] = use(i?.pdf),
    [attaching, setAttaching] = use(false);
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  const state = (state) => act("state", { id: i.id, state });
  const close = () => modal(null);
  const own = c ? w.invoices.filter((i) => i.client === c.id) : [];
  const covered = i && scheduledInvoices(w).some((x) => x.id === i.id);
  const full =
    !pro && !(i && active(i)) && w.invoices.filter(active).length >= freeLimit;
  const next = covered ? schedule(w, i).filter((r) => r.date >= day) : [];
  const customer = i && w.clients.find((c) => c.id === i.client);
  const attach = async (file) => {
    if (!file) return;
    setAttaching(true);
    E("");
    try {
      if (file.size > 2097152) throw Error("Choose a PDF under 2 MB.");
      const b64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      if (!b64.startsWith("JVBERi0")) throw Error("Choose a PDF file.");
      P(b64);
    } catch (e) {
      E(e.message || "Unable to read file.");
    } finally {
      setAttaching(false);
    }
  };
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className={table ? "large" : ""}
    >
      <div className="form">
        <div className="row">
          <h2>
            {m.title ||
              (i && type === "detail" && i.number) ||
              (c && type === "profile" && c.name) ||
              (c && type === "client" && "Edit client") ||
              titles[type]}
          </h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {type === "queue" &&
          m.items.map((item) => (
            <button
              className="row list"
              key={item.id}
              onClick={() => modal({ type: "detail", i: item })}
            >
              <span>
                {item.number}
                <small>
                  {item.promise
                    ? "Promised by " + dateLabel(item.promise)
                    : "Due " + dateLabel(item.due)}
                </small>
              </span>
              {money(item.amount, item.currency)}
              <ChevronRight />
            </button>
          ))}
        {["new", "edit"].includes(type) && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act("invoice", {
                ...values(e),
                id: i?.id,
                pdf,
                state: e.nativeEvent.submitter?.value,
              });
            }}
          >
            <Field
              name="number"
              label="Invoice number"
              placeholder="INV-0001"
              defaultValue={i?.number}
              maxLength={60}
            />
            {w.clients.length > 0 && (
              <label>
                Client
                <select
                  value={contact?.id || ""}
                  onChange={(e) =>
                    set(w.clients.find((c) => c.id === e.target.value))
                  }
                >
                  <option value="">New client</option>
                  {w.clients.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name} · {c.email}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {contact ? (
              <>
                <input type="hidden" name="name" value={contact.name} />
                <input type="hidden" name="email" value={contact.email} />
              </>
            ) : (
              <div className="pair">
                <Field label="Client name" name="name" />
                <Field type="email" label="Client email" name="email" />
              </div>
            )}
            <div className="pair">
              <Field
                label="Amount"
                type="number"
                name="amount"
                min=".01"
                step=".01"
                placeholder="0.00"
                defaultValue={i && i.amount / 100}
              />
              <label>
                Currency
                <select
                  name="currency"
                  defaultValue={i?.currency || w.invoices[0]?.currency || "USD"}
                >
                  {currencies.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="pair">
              <Field
                label="Issue date"
                type="date"
                name="issue"
                defaultValue={i?.issue || day}
              />
              <Field
                label="Due date"
                type="date"
                name="due"
                defaultValue={i?.due || shift(day, 14)}
              />
            </div>
            {pro ? (
              <label>
                Invoice PDF · optional, up to 2 MB
                {pdf ? (
                  <button
                    type="button"
                    className="text"
                    onClick={() => P(null)}
                  >
                    Remove attached PDF
                  </button>
                ) : (
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => attach(e.target.files[0])}
                  />
                )}
              </label>
            ) : (
              <small>PDF attachments are available on Pro.</small>
            )}
            <small>
              {w.mailReady && !w.paused
                ? "Active invoices use your automatic reminder schedule."
                : "Reminders are in preview mode. No email will be sent."}
            </small>
            {full && (
              <p className="billing-note">
                Your three Free slots are in use. Save this draft, then close an
                invoice or explore Pro in Settings.
              </p>
            )}
            <div className="row">
              <Btn
                kind="light"
                value="Draft"
                disabled={busy || attaching || !!err}
              >
                Save draft
              </Btn>
              <Btn value="Open" disabled={busy || attaching || !!err || full}>
                {i ? "Save & activate" : "Add invoice"}
              </Btn>
            </div>
          </form>
        )}
        {type === "detail" && (
          <>
            <div className="row">
              <h2>{money(i.amount, i.currency)}</h2>
              <Tag value={status(i, day)} />
            </div>
            <div>
              {customer.name}
              <small>{customer.email}</small>
            </div>
            <p>
              Issued {dateLabel(i.issue)} · Due {dateLabel(i.due)}
            </p>
            {["Draft", "Cancelled"].includes(i.state) && (
              <button
                className="danger"
                onClick={() => {
                  if (confirm("Delete this invoice permanently?"))
                    act("deleteInvoice", { id: i.id });
                }}
              >
                Delete invoice
              </button>
            )}
            {i.paid && <p>Paid {dateLabel(i.paid)}</p>}
            {i.pdf && (
              <a
                className="text"
                download="invoice.pdf"
                href={"data:application/pdf;base64," + i.pdf}
              >
                <Paperclip />
                Download PDF
              </a>
            )}
            {active(i) ? (
              <>
                <Btn onClick={() => state("Paid")}>
                  <Check />
                  Mark as paid
                </Btn>
                <PromiseForm {...{ w, i, day, act, busy }} />
                {!covered && (
                  <p>This invoice is outside your Free reminder limit.</p>
                )}
                {!(i.promise >= day) && (
                  <Btn
                    kind="light"
                    onClick={() =>
                      modal({ type: "mail", i, s: manualStage(w, i, day) })
                    }
                  >
                    <Mail />
                    Prepare a reminder
                  </Btn>
                )}
                <h3>Upcoming reminders</h3>
                {next.length ? (
                  next.map((t) => (
                    <button
                      key={t.key}
                      className="row list"
                      onClick={() => modal({ type: "mail", i, s: t })}
                    >
                      <span>
                        {t.name}
                        <small>{dateLabel(t.date)}</small>
                      </span>
                      Preview <ChevronRight />
                    </button>
                  ))
                ) : (
                  <small>No upcoming reminders.</small>
                )}
              </>
            ) : (
              <>
                <small>Reminders are stopped.</small>
                {full ? (
                  <a className="text" href="#settings">
                    Three active invoices · Explore Pro <ArrowRight />
                  </a>
                ) : (
                  <Btn onClick={() => state("Open")}>
                    {i.state === "Draft" ? "Activate" : "Reopen"} invoice
                  </Btn>
                )}
              </>
            )}
            {(active(i) || i.state === "Draft") && (
              <div className="row">
                <Btn kind="light" onClick={() => modal({ type: "edit", i })}>
                  <PenLine />
                  Edit invoice
                </Btn>
                <button className="danger" onClick={() => state("Cancelled")}>
                  Cancel invoice
                </button>
              </div>
            )}
          </>
        )}
        {type === "mail" && (
          <>
            <Letter msg={compose(w, i, s)} />
            {!routeNow().startsWith("demo-") && (
              <MailActions {...{ w, i, s }} />
            )}
            <Btn kind="light" onClick={() => modal({ type: "detail", i })}>
              View invoice
            </Btn>
          </>
        )}
        {type === "profile" && (
          <>
            <p>
              {c.email} {c.company}
            </p>
            <div className="row">
              <h3>Outstanding · {balances(own.filter(active))}</h3>
              <Btn kind="light" onClick={() => modal({ type: "client", c })}>
                Edit client
              </Btn>
            </div>
            <div className="box">{table(own)}</div>
            {!own.length && (
              <button
                className="danger"
                onClick={() => {
                  if (confirm("Delete this client?"))
                    act("deleteClient", { id: c.id });
                }}
              >
                Delete client
              </button>
            )}
          </>
        )}
        {type === "group" && <div className="box">{table(m.items)}</div>}
        {type === "client" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act("client", { ...values(e), id: c?.id });
            }}
          >
            <Field label="Client name" name="name" defaultValue={c?.name} />
            <Field
              type="email"
              label="Email"
              name="email"
              defaultValue={c?.email}
            />
            <Field
              label="Company (optional)"
              name="company"
              required={false}
              defaultValue={c?.company}
            />
            <Btn>Save client</Btn>
          </form>
        )}
        {type === "import" &&
          (pro ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const file = e.currentTarget.csv.files[0];
                  if (file.size > 1000000)
                    throw Error("Choose a CSV under 1 MB.");
                  act("import", { rows: parseCSV(await file.text()) });
                } catch (e) {
                  E(e.message);
                }
              }}
            >
              <p>
                Import up to 500 invoices. Use YYYY-MM-DD dates and one row per
                invoice. All imported invoices start active.
              </p>
              <a
                className="text"
                download="paynudge.csv"
                href={
                  "data:text/csv;charset=utf-8," +
                  encodeURIComponent(
                    headers +
                      "\nINV-2001,Studio One,accounts@example.com,1500,USD," +
                      day +
                      "," +
                      shift(day, 14),
                  )
                }
              >
                <Download />
                Download sample CSV
              </a>
              <Field label="Invoice CSV" type="file" name="csv" accept=".csv" />
              <Btn>Import invoices</Btn>
            </form>
          ) : (
            <p>
              Import up to 500 invoices at once with Pro.{" "}
              <a className="text" href="#settings">
                Explore Pro →
              </a>
            </p>
          ))}
        {type === "reset" && (
          <>
            <p>
              This replaces all changes in this demo with fresh sample invoices.
            </p>
            <Btn onClick={() => act("reset")}>Reset sample data</Btn>
          </>
        )}
        {type === "template" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act("template", draft);
            }}
          >
            <div className="row">
              {s.key === -1 ? (
                <Field
                  label="Stage name"
                  value={draft.name}
                  maxLength={60}
                  onChange={(e) => D({ ...draft, name: e.target.value })}
                />
              ) : (
                <h3>{s.name}</h3>
              )}
              <button
                type="button"
                className="text"
                onClick={() => V(!preview)}
              >
                {preview ? "Back" : "Preview email"}
              </button>
            </div>
            {preview ? (
              <Letter
                msg={
                  w.invoices.length
                    ? compose(w, w.invoices[0], draft)
                    : compose(
                        {
                          ...w,
                          clients: [
                            { name: "Sam", email: "sam@example.com", id: 1 },
                          ],
                        },
                        {
                          client: 1,
                          number: "INV-0001",
                          amount: 150000,
                          currency: "USD",
                          due: shift(day, -draft.offset),
                        },
                        draft,
                      )
                }
              />
            ) : (
              <>
                <label className="check">
                  <input
                    disabled={!pro}
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(e) => D({ ...draft, enabled: e.target.checked })}
                  />
                  Enabled
                </label>
                <Field
                  disabled={!pro}
                  label="Days from due date (negative for earlier)"
                  type="number"
                  min="-90"
                  max="90"
                  defaultValue={s.offset}
                  onChange={(e) => D({ ...draft, offset: +e.target.value })}
                />
                <Field
                  disabled={!pro}
                  label="Subject"
                  value={draft.subject}
                  onChange={(e) => D({ ...draft, subject: e.target.value })}
                />
                <label>
                  Message
                  <textarea
                    required
                    disabled={!pro}
                    value={draft.body}
                    rows="9"
                    onChange={(e) => D({ ...draft, body: e.target.value })}
                  />
                </label>
                <small>{tokens.map((t) => "{{" + t + "}}").join("  ")}</small>
                {pro ? (
                  <Btn>Save reminder</Btn>
                ) : (
                  <a className="text" href="#settings">
                    Customize reminders with Pro →
                  </a>
                )}
              </>
            )}
          </form>
        )}
        {(error || err) && (
          <p role="alert" className="err">
            {error || err}
          </p>
        )}
      </div>
    </dialog>
  );
}
async function api(op, p = {}, redirect = true) {
  const r = await fetch("/api/" + op, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(p),
    signal: AbortSignal.timeout(25000),
  }).catch(() => {
    throw Error("Unable to reach PayNudge. Check your connection and retry.");
  });
  const data = await r.json().catch(() => {
    throw Error("Service unavailable. Please retry.");
  });
  if (redirect && r.status === 401)
    window.dispatchEvent(new Event("pn-expired"));
  if (!r.ok) throw Error(data.error || "Unable to save changes.");
  return data;
}
function Recovery({ route, user, onDone }) {
  const reset = route !== "verify";
  const [sent, S] = use(false),
    [error, E] = use(""),
    [busy, B] = use(false);
  return (
    <div className="auth">
      <div className="sky" />
      <div className="paper">
        <div className="row">
          <Logo />
          <ThemeSwitch />
        </div>
        <h2>{reset ? "Reset your password" : "Verify email"}</h2>
        <form
          key={String(sent)}
          onSubmit={async (e) => {
            e.preventDefault();
            const p = values(e);
            B(true);
            E("");
            try {
              if (!sent) {
                await api(reset ? "forgot" : "verifyRequest", p);
                S(true);
              } else {
                await api(reset ? "reset" : "verify", p);
                onDone(reset);
              }
            } catch (e) {
              E(e.message);
            } finally {
              B(false);
            }
          }}
        >
          {sent ? (
            <>
              <p>
                If this account exists, look for a one-time code in your inbox.
                It expires in 15 minutes.
              </p>
              <Field
                name="code"
                label="Email code"
                autoComplete="one-time-code"
              />
              {reset && (
                <Field
                  type="password"
                  label="New password · 10+ characters"
                  name="password"
                  minLength={10}
                  autoComplete="new-password"
                />
              )}
            </>
          ) : (
            <Field
              type="email"
              name="email"
              label="Account email"
              defaultValue={user?.email}
            />
          )}
          {error && (
            <p role="alert" className="err">
              {error}
            </p>
          )}
          <Btn disabled={busy}>{sent ? "Continue" : "Request email code"}</Btn>
        </form>
        <a className="text" href={user ? "#settings" : "#login"}>
          Go back
        </a>
      </div>
    </div>
  );
}
function loadDemo() {
  try {
    return JSON.parse(localStorage.getItem("pn-demo")) || sample();
  } catch {
    return sample();
  }
}
function App() {
  const [demo, S] = use(loadDemo),
    [user, U] = use(() => {
      try {
        return (local && JSON.parse(localStorage.getItem("pn-user"))) || null;
      } catch {
        return null;
      }
    }),
    [m, M] = use(null),
    [error, E] = use(""),
    [busy, B] = use(false),
    [toast, T] = use(""),
    [route, R] = use(routeNow);
  const [plan, A] = use(() => {
    if (local) return "free";
    const query = new URLSearchParams(location.search).get("plan");
    if (isPeriod(query)) return query;
    try {
      return sessionStorage.getItem("pn-plan") || "free";
    } catch {
      return "free";
    }
  });
  function selectPlan(value) {
    const next = isPeriod(value) ? value : "free";
    A(next);
    if (!local)
      try {
        sessionStorage.setItem("pn-plan", next);
      } catch {}
  }
  const outcome =
    !local &&
    route === "settings" &&
    new URLSearchParams(location.search).get("billing");
  const page = route.replace(/^demo-/, "");
  const isDemo = route.startsWith("demo-");
  const workspace = nav.some((n) => n[0] === page);
  const modal = (m) => {
    E("");
    M(m);
  };
  const pending = useRef(null);
  const open = (page = "dashboard") => {
    if (page === "new") pending.current = { type: "new" };
    link("demo-" + (page === "new" ? "invoices" : page));
  };
  useEffect(() => {
    const change = () => {
      M(pending.current);
      pending.current = null;
      E("");
      R(routeNow());
    };
    const click = (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (local || !a || e.ctrlKey || e.metaKey || e.button !== 0) return;
      e.preventDefault();
      const dest = a.getAttribute("href").slice(1);
      if (dest === routeNow()) document.getElementById(dest)?.scrollIntoView();
      else link(dest);
    };
    const expired = () => {
      U(null);
      link("login");
    };
    window.addEventListener("pn-expired", expired);
    const events = ["hashchange", "popstate", "pn-route"];
    events.forEach((k) => addEventListener(k, change));
    document.addEventListener("click", click);
    return () => {
      window.removeEventListener("pn-expired", expired);
      events.forEach((k) => removeEventListener(k, change));
      document.removeEventListener("click", click);
    };
  }, []);
  useEffect(() => {
    const el = document.getElementById(route);
    document.title =
      route === "home"
        ? "PayNudge — Get paid. Without chasing."
        : (pages[route]?.[0] ||
            nav.find((n) => n[0] === page)?.[1] ||
            route[0].toUpperCase() + route.slice(1)) + " · PayNudge";
    if (el)
      el.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    else window.scrollTo({ top: 0, behavior: "instant" });
    if (
      !local &&
      !isDemo &&
      !workspace &&
      !user &&
      route !== "login" &&
      route !== "register"
    ) {
      let valid = true;
      api("load", {}, false)
        .then((r) => {
          if (valid) U(r);
        })
        .catch(() => {});
      return () => {
        valid = false;
      };
    }
    if (workspace && !isDemo && !local) {
      let valid = true;
      api("load")
        .then(async (r) => {
          if (!valid) return;
          U(r);
          if (
            r.billingReady &&
            r.portal &&
            ["return", "portal", "cancel"].includes(outcome)
          ) {
            const current = await api("billingSync");
            if (valid) U(current);
          }
        })
        .catch((err) => {
          if (valid) {
            if (err.message === "Please sign in.") U(null);
            else E(err.message);
          }
        });
      return () => {
        valid = false;
      };
    }
  }, [route]);
  useEffect(() => {
    if (!toast) return;
    let t = setTimeout(() => T(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!workspace || local || isDemo || busy || m || !user) return;
    let valid = true;
    const refresh = () => {
      if (!document.hidden)
        api("load")
          .then((data) => {
            if (valid) U(data);
          })
          .catch((e) => {
            if (valid) E(e.message);
          });
    };
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      valid = false;
      clearInterval(timer);
      removeEventListener("focus", refresh);
    };
  }, [route, busy, m, !!user]);
  async function act(op, p) {
    if (busy) return;
    B(true);
    E("");
    try {
      if (local && !isDemo) {
        const next =
          op === "register"
            ? createWorkspace(p.name.trim(), p.zone, "Pro")
            : update(user, op, p);
        if (!next.sender) throw Error("Enter your name.");
        try {
          localStorage.setItem("pn-user", JSON.stringify(next));
        } catch {
          throw Error(
            "Local storage is disabled or full. Try a smaller attachment.",
          );
        }
        U(next);
        if (op === "register") {
          link("dashboard");
          return;
        }
      } else if (isDemo) {
        const next = op === "reset" ? sample() : update(demo, op, p);
        try {
          localStorage.setItem("pn-demo", JSON.stringify(next));
        } catch {
          throw Error("Device storage is full or disabled. Try a smaller PDF.");
        }
        S(next);
      } else {
        const result = await api(op, p);
        if (op === "billing") {
          location.assign(result.url);
          return;
        }
        U(result);
        if (op === "billingSync" || op === "proInterest") return;
        if (op === "login" || op === "register") {
          link(isPeriod(plan) ? "settings" : "dashboard");
          return;
        }
      }
      M(null);
      T(
        op === "state" && p.state === "Paid"
          ? "Payment recorded · Reminders stopped"
          : op === "import"
            ? p.rows.length + " invoices imported"
            : "Changes saved",
      );
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  async function leave() {
    if (!isDemo && !local) {
      try {
        await api("logout");
        selectPlan("free");
        U(null);
      } catch {
        E("Sign out failed. Please try again.");
        return;
      }
    }
    link("home");
  }
  useEntry(route, ".auth .paper,.info article");
  if (!local && ["forgot", "verify", "reset"].includes(route))
    return (
      <Recovery
        key={route}
        {...{ route, user }}
        onDone={(reset) => {
          if (reset) U(null);
          link(!reset && user ? "settings" : "login");
        }}
      />
    );
  if (Object.hasOwn(pages, route))
    return <Info key={route} {...{ route, Logo, local, api }} />;
  if (workspace && (isDemo || user)) {
    const w = isDemo ? demo : user;
    return (
      <>
        <Workspace
          key={route}
          {...{ w, page, modal, act, leave }}
          account={{ plan, selectPlan, busy, outcome }}
          error={!m && error}
          demo={isDemo}
          open={isDemo ? open : link}
        />
        {m && <Dialog key={m.type} {...{ m, w, modal, act, error, busy }} />}
        {toast && (
          <div className="toast" role="status">
            <CheckCircle2 />
            {toast}
          </div>
        )}
      </>
    );
  }
  if (workspace || ["login", "register"].includes(route)) {
    const register = route === "register";
    return (
      <div className="auth">
        <div className="sky" />
        <Art />
        <div className="paper" key={route}>
          <div className="row">
            <Logo />
            <ThemeSwitch />
          </div>
          {local ? (
            <>
              <h2>{user ? "Welcome back" : "Your invoice workspace"}</h2>
              <p>
                Track invoices and preview reminders on this device. Data stays
                in local storage. Automatic email, account sync and billing
                require a connected server.
              </p>
              {user ? (
                <Btn onClick={() => link("dashboard")}>
                  Open workspace <ArrowRight />
                </Btn>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    act("register", {
                      ...values(e),
                      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                    });
                  }}
                >
                  <Field
                    label="Your name or business"
                    name="name"
                    maxLength={80}
                  />
                  <Btn>
                    Start on this device <ArrowRight />
                  </Btn>
                  {error && <p className="err">{error}</p>}
                </form>
              )}
              <Btn kind="light" onClick={() => open()}>
                Explore sample data
              </Btn>
            </>
          ) : workspace ? (
            error ? (
              <>
                <p className="err">{error}</p>
                <Btn onClick={() => location.reload()}>Retry</Btn>
              </>
            ) : (
              <p>Opening your workspace…</p>
            )
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act(route, {
                  ...values(e),
                  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                });
              }}
            >
              <h2>{register ? "Create your workspace" : "Welcome back"}</h2>
              {isPeriod(plan) && (
                <p className="billing-note">
                  {prices[plan].label} Pro · {prices[plan].display}/{plan}.
                  Review your plan after signing in. Signup is free.{" "}
                  <button
                    type="button"
                    className="text"
                    onClick={() => selectPlan("free")}
                  >
                    Choose Free
                  </button>
                </p>
              )}
              {register && (
                <Field
                  label="Your name or business"
                  name="name"
                  maxLength={80}
                />
              )}
              <Field
                type="email"
                name="email"
                label="Email"
                autoComplete="email"
              />
              <Field
                type="password"
                name="password"
                label="Password · 10+ characters"
                minLength={10}
                maxLength={256}
                autoComplete={register ? "new-password" : "current-password"}
              />
              {error && <p className="err">{error}</p>}
              <Btn disabled={busy}>
                {register ? "Create free account" : "Log in"} <ArrowRight />
              </Btn>
              {register && (
                <small>
                  Review our{" "}
                  <a className="legal" href="#terms">
                    Terms
                  </a>{" "}
                  and{" "}
                  <a className="legal" href="#privacy">
                    Privacy policy
                  </a>{" "}
                  before signing up.
                </small>
              )}
              <a className="text" href={register ? "#login" : "#register"}>
                {register
                  ? "Already have an account? Log in"
                  : "Create a free account"}
              </a>
              {!register && <a href="#forgot">Forgot password?</a>}
            </form>
          )}
          <a href="#home">← Back to home</a>
        </div>
      </div>
    );
  }
  return (
    <Marketing
      user={user}
      open={open}
      start={(p) => {
        selectPlan(p);
        link(
          user
            ? !local && isPeriod(p)
              ? "settings"
              : "dashboard"
            : "register",
        );
      }}
    />
  );
}
createRoot(document.getElementById("root")).render(<App />);
