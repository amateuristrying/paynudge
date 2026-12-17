# PayNudge for Android

Open this directory as a project in Android Studio. Install platform 36, use JDK 17 and run the app module. From a terminal, run `./gradlew testDebugUnitTest assembleDebug`. The project uses the Gradle 8.14.3 wrapper, AGP 8.6.1, Kotlin 2.0.21, Jetpack Compose and Material 3. Compile SDK 36 exceeds this version of AGP’s tested range. Validate a Gradle build before release.

The native app has its own application ID, app.paynudge.nativeapp. It does not share data with the earlier WebView build. Android 8 and later are targeted. A public release needs release signing and a production origin.

## Try the APK

1. Install the debug APK on a test phone. Choose **Explore sample data** to see the native screens without a server. Changes are disabled for the sample.
2. To use a real account, start the Node server from the repository root. It listens at http://127.0.0.1:4310. Use the hosted web app in a browser to create your account and first invoice.
3. For a USB-connected development device with ADB access, run `adb reverse tcp:4310 tcp:4310` on the computer. Use the default loopback URL on the Android login screen. For a deployed backend, enter the trusted HTTPS origin, including the scheme but no subpath. Do not enter credentials on an untrusted server.
4. Log in with the same account. Mark an invoice paid, then return to the browser. Changes load on focus, navigation and periodic refresh. Use the refresh arrow in the Android header to request the latest workspace immediately.
5. Invoices supports PDF selection and CSV import with Pro. CSV headers in order are number, name, email, amount, currency, issue, due. Use ISO dates. The Settings screen opens the configured Stripe portal for subscription management and billing invoices. This development flow needs app-store payment review before distribution.

## Structure

The application object provides the API, token vault and repository. PayViewModel exposes a StateFlow and performs operations through the shared server. MainActivity holds the Navigation Compose graph. Components, Invoices and Manage contain reusable controls and screens. Models handles status, amounts and preview substitution.

The server is the source of truth. The device keeps an AES-GCM encrypted session and latest workspace snapshot using Android Keystore, excluding PDF bodies. There is no separate invoice database or offline write queue. Sign-out clears the local credentials and snapshot. If a sign-out request cannot reach the service, the remote session expires after seven days. Password reset revokes all sessions. Notification preferences control the in-app overdue alert. There is no push service. Reminders run on the server.

## Validation

The original debug APK was compiled directly with the Kotlin compiler and Compose plugin and packaged with Android SDK tools. V2 and V3 signatures were verified. The Gradle socket lock and ADB startup were blocked in the build environment. JVM tests passed. Check actual phone and tablet behavior before distributing.
