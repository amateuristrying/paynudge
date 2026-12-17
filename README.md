# PayNudge

**Get paid. Without chasing.**

PayNudge tracks invoices and sends scheduled payment reminders. Clients pay through your usual payment method. Mark an invoice paid to update the balance and stop future follow-ups.

![PayNudge paper plane and wordmark](website/public/social.png)

## Applications

| Directory | Contents |
| --- | --- |
| [website](website/) | React site, web dashboard, GSAP animations, theme controls, public assets and build script |
| [android](android/) | Native Kotlin app with Jetpack Compose and Material 3 |
| [ios](ios/) | SwiftUI and WebKit client for the Apple Silicon iOS Simulator |

## Run locally

Install Node.js 22.18 or newer. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [PayNudge locally](http://127.0.0.1:4310/). Choose **Sign up** for a new workspace or **Explore the product** for a sample workspace. To run the test suite, use `npm run build && npm test`.

The server stores each account in SQLite under the ignored `data/` directory. Email and billing are disabled by default. To configure them, copy [.env.example](.env.example) to `.env` and follow the [operations guide](docs/PayNudge-Operations.md). Keep credentials and customer records out of version control.

## Try the subscription workflow

Open the [local demo](http://127.0.0.1:4310/demo-dashboard), select an overdue invoice under **Follow-ups** and record a payment promise. The dashboard moves that invoice to **On hold**. In a connected Free workspace, **Explore Pro** shows monthly and annual options. Without Stripe settings the form records a revocable launch notification request. Real upgrades require a matching subscription confirmed by Stripe.

Run `npm run readiness` to check deployment settings and configured prices. Run `npm run metrics` to inspect aggregate workspace and subscription counts. See [subscription operations](docs/PayNudge-Operations.md#subscription-operations) for setup and testing.

## Shared resources

| Directory | Purpose |
| --- | --- |
| [server](server/) | Account sessions, API, SQLite persistence, billing and scheduled reminders |
| [shared](shared/) | Invoice rules, money and date helpers, CSV parsing and templates used by the web client and server |
| [brand](brand/) | Logos, artwork generators, fonts and [identity guide](brand/Guide.md) |
| [tests](tests/) | Web, model, API and provider tests. Android tests live with the Android app. |
| [docs](docs/) | [Deployment and API](docs/PayNudge-Operations.md) and [test coverage](docs/PayNudge-Test-Results.md) |
| [notices](notices/) | Third-party notices |

The mobile clients connect to the same server when configured. The standalone HTML preview and the default iOS preview keep their own device data. Neither syncs with an account.
