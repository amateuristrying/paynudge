# PayNudge verification · 18 December 2026

## Passed

- The production build generated the pre-rendered website, connected workspace, standalone HTML, metadata, social image and separate theme loader.
- 47 Node tests passed. These include component rendering, HTML and API routes, theme preference initialization, form data validation, invoice and client changes, cross-session synchronization, CSV import, PDFs, verification code expiry checks at redemption, session revocation, Pro permissions, signed billing events, mock checkout, reminder timing, deduplication and retries.
- New billing tests use simulated Stripe responses to check price mismatches, plan switching, concurrent requests, retries after reopening SQLite, returning without a confirmed subscription, wrong customers, unrelated products, webhook failures, stale signatures, missed events and portal recovery. Additional tests cover opt-in removal, metrics, dashboard rendering, scheduling limits and payment promises across a downgrade.
- Browser checks used a separate SQLite database. Annual pricing persisted through reload and signup. The Free account could join and leave the notification list, add a due invoice, preview a manual draft and navigate to Pro. The demo kept a promised payment date after reload. Checked day and night themes, including the dashboard and upgrade screen at 375 pixels wide.

## Previous Android checks · 17 December 2026

- Four Kotlin JVM tests passed with JUnit 4.13.2. They cover due and closed states, currency separation, account entitlement and template rendering, and refusing an insecure remote API origin.
- The native APK compiled with Kotlin 2.0.21 and its Compose compiler plugin. Android SDK build tools 36 packaged the app. Android signature verification passed for APK v2 and v3. The manifest identifies app.paynudge.nativeapp, a launcher activity, minimum API 26 and target API 36. The APK contains compiled Compose screens, fonts, graphic assets and coroutine service registrations. It contains no embedded HTML workspace.
- Web and native requests were exercised directly against the actual Node request handler using an in-memory SQLite database. The test created a browser account, opened a separate bearer-token session, changed an invoice from that session, checked the browser state and revoked both sessions on reset.

## Verification limits

The Android and iOS projects were unchanged in this web release. Native device testing remains outstanding. No external deployment, live charge, real Stripe test-mode checkout, announcement or email delivery was performed. Simulated provider tests do not verify merchant configuration or deliverability.

## Reproduce

Run `npm ci`, `npm run build` and `npm test` at the repository root. Run `./gradlew testDebugUnitTest assembleDebug` in the Android project with Android SDK 36, JDK 17 and dependency access. See the operations guide for the browser and phone test sequence.
