#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
if [[ ! -f dist/PayNudge.html || ! -f dist/icon512.png ]]; then
  npm run build
fi
out=dist/PayNudge.app
mkdir -p "$out" .cache/swift
cp dist/PayNudge.html ios/Info.plist "$out/"
if [[ -n "${APP_ORIGIN:-}" ]]; then
 [[ "$APP_ORIGIN" =~ ^https://[a-zA-Z0-9.-]+$ ]] || exit 1
 plutil -insert WorkspaceOrigin -string "$APP_ORIGIN" "$out/Info.plist"
fi
node -e "for(const n of [2,3])require('sharp')('dist/icon512.png').resize(n*60).removeAlpha().png().toFile('dist/PayNudge.app/Icon@'+n+'x.png')"
sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
xcrun --sdk iphonesimulator swiftc -parse-as-library -O -sdk "$sdk" -target arm64-apple-ios17.0-simulator -module-cache-path "$PWD/.cache/swift" ios/PayNudge.swift -o "$out/PayNudge"
codesign --force --sign - "$out"
codesign --verify "$out"
(cd dist && zip -qry PayNudge-iOS-Simulator.zip PayNudge.app)
