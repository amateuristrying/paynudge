# PayNudge for iOS

This is a SwiftUI app that displays the PayNudge interface in WKWebView. The supplied build script targets Apple Silicon Macs running Xcode with the iOS 17 or newer Simulator SDK.

From the repository root, build the web assets and simulator client.

```sh
npm ci
npm run build
./ios/build.sh
```

With a simulator running, install and launch the app.

```sh
xcrun simctl install booted dist/PayNudge.app
xcrun simctl launch booted app.paynudge.mobile
```

By default, the app embeds the local web build and uses device storage. To sign in to the same server as Android and the browser, set `APP_ORIGIN` to the trusted HTTPS origin of your deployment when running `./ios/build.sh`. Do not include a path or trailing slash.

This simulator bundle is not signed for a physical iPhone or App Store distribution.
