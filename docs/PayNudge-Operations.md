# PayNudge deployment and API

## Starting locally

Use Node 22.18 or newer with built-in SQLite. Run `npm ci`, then `npm run dev` from the repository root to build the website and start the server. Open http://127.0.0.1:4310 in a browser. Use **Sign up** to create a workspace. The standalone HTML has no connection to this database.

For a source build use `npm ci`, `npm run build`, `npm test` and `npm start`. The build includes all dependencies in the browser bundle. Keep Node running for scheduled delivery. Never serve the project directory as a public document root.

## Production configuration

1. Create a private directory for the service, owned by a dedicated unprivileged account. Copy the source, lockfile and static assets. Use a persistent volume for data. Keep the .env file readable only by the service account. The server creates data/pay.db and its WAL files.
2. Copy .env.example to .env. Set ORIGIN to the exact external HTTPS origin without a trailing slash. For a domain build use `node --env-file=.env website/build.js` after `npm ci`. This generates absolute canonical URLs, sitemap entries and the social image URL. Without a domain the local build uses relative assets and does not advertise sitemap entries.
3. Run `node --env-file=.env server/main.js` in a supervised process. Use one persistent instance on a host with storage, not an ephemeral static hosting service. Set its working directory to the application root. Restart on failure and collect logs without bodies, cookies, tokens or email codes.
4. Terminate TLS at a reverse proxy on the same host. Forward all paths to 127.0.0.1 on PORT. Preserve Origin, cookies, Authorization, X-PayNudge-Client and the original raw Stripe request body. Accept requests up to 4 MB at the proxy. Set rate limits at the edge. The app sees the proxy address for its basic in-memory abuse limits. Cache only versioned static assets. Use HTTPS with a trusted certificate.
5. Use a private pilot first. Monitor the contact inbox, SMTP provider console, subscription changes, job failures, free disk space and backup integrity. Take consistent SQLite backups and test restore. The server records contact requests in the support table for the operator to review. It does not forward contact requests by email.
6. Connect Android using the same HTTPS origin. For USB development only, run `adb reverse tcp:4310 tcp:4310` and keep the app’s loopback origin. Sign in with the same account. Never enter credentials against an unknown host.

### Environment

| Name | Purpose |
| --- | --- |
| DATABASE_PATH | Optional SQLite file. Defaults to data/pay.db. Use a separate database for test and live mode. Create the parent directory before starting. |
| PORT | Loopback port. Defaults to 4310. |
| ORIGIN | Exact browser origin. Used for request validation, Stripe redirects and production build metadata. |
| ENABLE_EMAIL | Defaults to no. Set yes only after confirming sender identity, intended recipients and test data. |
| RESEND_KEY | Server-side Resend API key. |
| FROM_EMAIL | Sender mailbox on a verified domain. Replies use the workspace account email. |
| STRIPE_KEY | Server-side Stripe secret key. Start in test mode. |
| STRIPE_WEBHOOK_SECRET | Signing secret of the registered endpoint. |
| PRICE_MONTH | Recurring Stripe price ID for USD 2.50 per month. |
| PRICE_YEAR | Recurring Stripe price ID for USD 25 per year. |

No live credentials are included. The browser does not receive provider secrets. Billing and email are independent. Missing provider configuration does not manufacture successful payment or delivery events.

## Provider setup

Create one Stripe product with two active, licensed, per-unit USD prices, one at 250 cents every month and one at 2,500 cents every year. Keep the default Stripe checkout and portal domains. Set the customer portal to allow payment method changes, billing invoice history, interval changes and cancellation. Point the webhook at /api/stripe and subscribe to `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid` and `invoice.payment_failed`. Use test signatures and test-mode accounts before configuring production. Checkout redirects alone never unlock Pro. Valid signed changes trigger a Stripe subscription lookup. Only active and trialing subscriptions for the configured prices qualify. A pending cancellation retains access until the provider ends the subscription. Past due status falls back to Free and displays a payment update prompt. The service keeps custom stages for reinstatement. Billing history in the app shows subscription changes. Actual invoices and receipts are in the Stripe portal.

The billing interface injected into makeHandler has ready, checkout(store, owner, period), refresh(store, owner) and webhook(store, rawBody, signature) members. A Razorpay implementation would need provider-specific credentials, customer and subscription mappings, signed callbacks and tests. No Razorpay integration is active.

Enable Resend only in a controlled environment. A workspace must verify the owner email in Settings before reminder delivery. Verification and recovery codes expire in 15 minutes and are single-use. Never log codes. The schedule starts at 09:00 in the workspace time zone by default. Standard offsets are −3, 0, +3, +7 and +14 days. Pro may set up to 15 stages, each within 90 days of due date. Disabled stages, drafts, paid and cancelled invoices are skipped. A payment cannot recall a message already submitted. A missed calendar day is skipped. Failures are retried within the same local day, at most four attempts in total. The scheduler checks roughly once a minute while the server is running. Activity records submission and acceptance, not receipt or open tracking. Free limits scheduling to the oldest three open invoices after a downgrade. The activity feed retains up to 500 entries.

## Subscription operations

Use one PayNudge server process for each database. Startup adds the checkout, billing_sync and pro_interest tables without changing existing accounts. Back up SQLite before upgrading. Keep test and live customers, signing secrets, price IDs and databases separate. Avoid changing price IDs without migrating subscriptions because entitlement checks only recognize the configured IDs.

1. Set the environment variables in the private `.env` file. The npm build, start, readiness and metrics scripts read it automatically. Rebuild after changing ORIGIN. Run `npm run readiness` from the repository root. It checks build files, HTTPS origin and configuration, then reads both Stripe prices if configured. It exits nonzero for missing settings or mismatched prices. It never starts a checkout or sends email.
2. Start in test mode. Create a new account from annual pricing. Confirm the annual interval survives a refresh. Cancel checkout, retry, switch to monthly and check that only one hosted session is usable. Complete test checkout and verify the account becomes Pro. Exercise portal cancellation and payment failure, then verify that restoring Pro restores the saved templates. Confirm signed events arrive at the webhook endpoint and test retries. Verify the sender and test delivery to an address under your control before inviting users.
3. Review `npm run metrics` against the correct database. Counts reflect current accounts, invoices, Free capacity, opt-ins, unresolved sessions, active memberships, trials, cancellations scheduled at period end and past-due memberships. Use Stripe for actual collections, refunds and revenue. The command is read-only and prints no contact information.

The checkout request stores its parameters and idempotency key before calling Stripe. Checkout sessions last two hours. A plan switch expires the previous open session before creating another. A per-account lock rejects overlapping operations with a retryable response. An existing subscription routes to the billing portal. The server looks up the signed-in account’s Stripe customer on return. URL parameters only affect the message shown in the browser. Signed events trigger a current subscription lookup and event IDs are recorded in the same transaction as access changes. A background worker checks up to 25 due accounts per pass, roughly once a minute, targeting an hourly refresh for subscriptions and pending checkouts. Failures preserve the last known state and schedule another attempt in five minutes.

When Stripe is unconfigured, signed-in Free users can opt in for a single launch notice and withdraw in Settings. Each owner has at most one record in pro_interest. Upgrading clears it. This is an operator-managed list. No announcement is sent automatically. Before contacting anyone, confirm their current opt-in, verified account email and authorization to send.

## Payment promises and manual outreach

Open an invoice from Follow-ups. Pro users can record a promised payment date. Automatic reminders skip dates through that day in the workspace time zone. There is no catch-up email. The next calendar day, the unpaid invoice returns to Follow-ups. Clearing the promise restores the regular schedule. A hold remains in force on downgrade and can still be cleared. Closing an invoice clears its promise. Manual drafts open in the user’s email app. Check the recipient, attach the PDF if needed and review automatic follow-ups separately.

## API reference

Use JSON POST requests to /api/ followed by an operation from the table. The web client uses the exact configured Origin and an HTTP-only SameSite=Lax cookie. HTTPS enables Secure. Android uses X-PayNudge-Client set to android, no Origin or cookies, and Authorization set to Bearer followed by a space and its session token. Only native register and login responses contain a token. Sessions expire after seven days. Password reset invalidates existing sessions. Use HTTPS except for local USB development.

| Operation | Input and effect |
| --- | --- |
| register | name, email, password (10–256 characters), IANA zone. Creates a Free workspace. |
| login, logout | email and password to log in. Empty object to revoke the active session. |
| load | Empty object. Returns only the current account’s workspace. |
| forgot, verifyRequest | email. Request a one-time account code if delivery is configured. |
| reset, verify | code and, for reset, password. |
| client | name, email, optional company. Include id for edits. |
| deleteClient | id. Rejects a client with associated invoices. |
| invoice | number, name, email, amount in decimal major units, currency, issue and due as YYYY-MM-DD, optional state Open or Draft, optional base64 PDF. Include id for edits. Omit pdf to keep it or send null to clear. |
| import | Pro only. Send rows as an array or csv as UTF-8 text with the header below. Up to 500 rows, validated together. |
| state | id and state Open, Draft, Paid or Cancelled. Due, Upcoming and Overdue are computed from Open. |
| deleteInvoice | id. Permanently removes the selected invoice from the account. |
| template | key, offset, enabled, subject and body. Use key −1 plus name to add a stage. Pro only. |
| settings | sender, instructions, zone, hour (integer 0–23), paused, optional business and notifications. |
| promise | id and until as YYYY-MM-DD to hold reminders for an open invoice on Pro. Send null to clear a promise. |
| proInterest | period month or year to request one notice while billing is offline. Send null to withdraw. |
| billingSync | Empty object. Looks up the authenticated account’s subscription and returns the current workspace. |
| billing | period month, year or portal. Returns a hosted URL. Active subscribers use the portal. |
| stripe | Provider endpoint. Use the signed event body unchanged. |
| contact | email and message up to 2,000 characters. Creates a support record. |

Invoice input amounts use decimal major units. Returned amounts use integer cents. Currency balances remain separate. Workspace mutations return the updated workspace except logout, contact, recovery and verification which acknowledge success. Errors contain an error string. A 401 requires sign-in. The web and mobile clients refresh on navigation or resume and periodically while active. The Android snapshot omits PDF bodies. Refresh before editing on a second device. There is no conflict-resolution layer for simultaneous edits.

```csv
number,name,email,amount,currency,issue,due
INV-1001,Example Studio,billing@example.com,250.00,USD,2026-12-01,2026-12-31
```

## Release gates

- Test the responsive UI and motion in real browsers, on a small phone, and on a tablet. Check both themes and the reduced-motion setting. Exercise navigation, uploads, keyboard interaction and accessibility.
- Run Stripe test checkout, renewal, interval change, failed payment, cancellation, replay and recovery. Confirm domain ownership, email verification, provider acceptance, delivery, bounce handling and abuse controls. Review rate limits and add sender quotas before opening registration.
- Protect stored financial data and backups. Add malware screening and protected object storage for PDFs before high-volume use. Large current workspaces load as a single snapshot. Add indexed records, optimistic concurrency and job monitoring before scaling.
- Review contact handling, retention, account deletion, customer support, privacy and terms with the operator. These pages are drafts. Supply the business identity and approved policies before launch.
- Test the Gradle build in Android Studio. Verify device startup, native navigation, PDF and CSV pickers, secure storage, sync, server origin and billing return. Use a production signing key and review mobile payment and store requirements before distribution.
