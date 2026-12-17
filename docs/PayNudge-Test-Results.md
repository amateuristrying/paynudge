# PayNudge verification · 17 December 2026

## Passed

- The production build generated the pre-rendered website, connected workspace, standalone HTML, metadata, social image and separate theme loader.
- 35 Node tests passed. These include component rendering, HTML and API routes, theme preference initialization, form data validation, invoice and client changes, cross-session synchronization, CSV import, PDFs, verification code expiry checks at redemption, session revocation, Pro permissions, signed billing events, mock checkout, reminder timing, deduplication and retries.
- Four Kotlin JVM tests passed with JUnit 4.13.2. They cover due and closed states, currency separation, account entitlement and template rendering, and refusing an insecure remote API origin.
- The native APK compiled with Kotlin 2.0.21 and its Compose compiler plugin. Android SDK build tools 36 packaged the app. Android signature verification passed for APK v2 and v3. The manifest identifies app.paynudge.nativeapp, a launcher activity, minimum API 26 and target API 36. The APK contains compiled Compose screens, fonts, graphic assets and coroutine service registrations. It contains no embedded HTML workspace.
- Web and native requests were exercised directly against the actual Node request handler using an in-memory SQLite database. The test created a browser account, opened a separate bearer-token session, changed an invoice from that session, checked the browser state and revoked both sessions on reset.

## Verification limits

Local TCP listeners and Gradle’s file-lock socket were denied by the execution environment. ADB could not start. The APK was built with the Kotlin compiler, AAPT2, D8, zipalign and apksigner directly. The Android Studio wrapper build, device installation, emulator, small and large screen layouts, keyboard behavior, file pickers, and device-to-server transport still need testing.

A browser policy prevented opening the local file. The site was checked through compiled output, component rendering, route tests and script parsing. Actual browser playback of GSAP, visual quality on different screens and day/night transitions remain unverified. External hosting, production DNS and TLS were not configured. Stripe and Resend transport tests used simulated responses. No payment was made and no email was sent.

## Reproduce

Run `npm ci`, `npm run build` and `npm test` in the website project. Run `./gradlew testDebugUnitTest assembleDebug` in the Android project with Android SDK 36, JDK 17 and dependency access. See the operations guide for the browser and phone test sequence.
