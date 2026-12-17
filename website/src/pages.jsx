import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { ThemeSwitch } from "./motion.jsx";
export const pages = {
  privacy: [
    "Privacy policy",
    [
      [
        "Workspace information",
        "PayNudge stores your account email, business name, client contacts, invoice details, uploaded files, payment status and reminder history to run the workspace. Passwords are stored as salted hashes.",
      ],
      [
        "Email and subscriptions",
        "When connected, Resend receives the recipient, message and any attached invoice to deliver a reminder. Stripe handles the subscription checkout. PayNudge stores subscription identifiers and status. If you join the Pro list, we store your plan preference with your account to contact you once about availability. You can leave the list in Settings. Your client pays you separately.",
      ],
      [
        "On your device",
        "The website uses an HTTP-only session cookie and saves your display preference on this device. This browser tab remembers the plan you select during signup. The demo and offline edition keep their own local data. Use fictional information in the demo.",
      ],
      [
        "Retention and requests",
        "Workspace records remain in the service until removed. The activity feed keeps up to 500 events. Contact support to request a copy, correction or deletion. Include your account email and leave out passwords and payment details.",
      ],
    ],
  ],
  terms: [
    "Terms of use",
    [
      [
        "Using PayNudge",
        "Use PayNudge for legitimate business invoices and only contact people you are authorized to bill. Keep credentials private and confirm the amount, recipient and payment instructions before starting a schedule.",
      ],
      [
        "Reminders and payments",
        "PayNudge schedules reminders. It does not collect your invoice payments or confirm bank transfers. Record payments promptly to stop future reminders. Messages already submitted for delivery cannot be recalled.",
      ],
      [
        "Subscriptions",
        "Free includes three active invoices. Pro renews at the monthly or annual price shown at checkout until cancelled. Manage renewal and cancellation in Settings. Fair use excludes unsolicited bulk email and abusive activity.",
      ],
      [
        "Getting help",
        "Contact support if your account or billing status looks incorrect. Keep independent copies of your invoices.",
      ],
    ],
  ],
  contact: ["Contact PayNudge", []],
};
export function Info({ route, Logo, local, api }) {
  const [state, set] = useState("");
  return (
    <div className="info">
      <header>
        <Logo />
        <ThemeSwitch />
      </header>
      <article>
        <a className="text" href="#home">
          ← Home
        </a>
        <h1>{pages[route][0]}</h1>
        {pages[route][1].map(([h, p]) => (
          <section key={h}>
            <h2>{h}</h2>
            <p>{p}</p>
          </section>
        ))}
        {route !== "contact" ? (
          <a className="text" href="#contact">
            Contact support <ArrowRight />
          </a>
        ) : local ? (
          <p>
            Support is available on the connected website. This offline edition
            cannot submit a request.
          </p>
        ) : state === "sent" ? (
          <p role="status">
            Your request is saved. We’ll use your email to reply.
          </p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              set("busy");
              try {
                await api("contact", data);
                set("sent");
              } catch (err) {
                set(err.message);
              }
            }}
          >
            <p>
              Send a question about your account, billing, or the product. Leave
              out passwords and client information.
            </p>
            <label>
              Reply email
              <input name="email" required type="email" />
            </label>
            <label>
              Message
              <textarea name="message" required maxLength="2000" rows="6" />
            </label>
            <button className="btn" disabled={state === "busy"}>
              Submit request <ArrowRight />
            </button>
            {state && state !== "busy" && <p role="alert">{state}</p>}
          </form>
        )}
      </article>
    </div>
  );
}
