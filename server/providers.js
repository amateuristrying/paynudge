import { check } from "../shared/model.js";
export {
  stripeBilling,
  billing,
  verify,
  webhook,
  billingReady,
} from "./billing.js";
const env = process.env;
export const mailReady = !!(
  env.ENABLE_EMAIL === "yes" &&
  env.RESEND_KEY &&
  env.FROM_EMAIL
);
export async function send({ msg, pdf, sender, email }, key) {
  check(mailReady);
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: {
      Authorization: "Bearer " + env.RESEND_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({
      from:
        sender.replace(/[<>"\\,]/g, "") +
        " via PayNudge <" +
        env.FROM_EMAIL +
        ">",
      to: [msg.to],
      reply_to: email,
      subject: msg.subject,
      text: msg.text,
      attachments: pdf
        ? [{ filename: "invoice.pdf", content: pdf }]
        : undefined,
    }),
  });
  check(r.ok, "Email service HTTP " + r.status);
}
export async function accountCode(to, purpose, code) {
  check(mailReady, "Account email delivery is not configured.");
  const action =
    purpose === "verify"
      ? "Verify your PayNudge email"
      : "Reset your PayNudge password";
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: "Bearer " + env.RESEND_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "PayNudge <" + env.FROM_EMAIL + ">",
      to: [to],
      subject: action,
      text:
        action +
        " by pasting this single-use code in PayNudge within 15 minutes.\n\n" +
        code +
        "\n\nIf you did not request this, ignore this email.",
    }),
  });
  check(r.ok, "Account email unavailable. Try again later.");
}
