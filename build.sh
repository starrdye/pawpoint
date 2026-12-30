#!/bin/sh
# Builds Pawpoint.app, for Apple silicon and Intel Macs. Needs Xcode's command line tools; nothing is downloaded.
set -e
cd "$(dirname "$0")"
OUT="${1:-dist/Pawpoint.app}"; APP="$OUT.new"      # built beside the old one and swapped at the end, so a copy that is open keeps its files
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
T=$(mktemp -d); for a in arm64 x86_64; do swiftc -O -swift-version 5 -target "$a-apple-macosx14.0" Sources/*.swift -o "$T/$a" & done; wait
lipo -create "$T/arm64" "$T/x86_64" -output "$APP/Contents/MacOS/Pawpoint"; rm -r "$T"
cp -R web "$APP/Contents/Resources/web"; rm -f "$APP/Contents/Resources/web/test.html"
mkdir "$APP/Contents/Resources/site"; cp site/index.html site/site.css site/site.js site/sample-fatcat.jpg site/sample-coat.png "$APP/Contents/Resources/site/"      # the guide
cp icon/Pawpoint.icns "$APP/Contents/Resources/"      # drawn by icon/make.sh
cat > "$APP/Contents/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Pawpoint</string><key>CFBundleExecutable</key><string>Pawpoint</string><key>CFBundleIconFile</key><string>Pawpoint</string>
<key>CFBundleIdentifier</key><string>local.pawpoint.cat</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleDevelopmentRegion</key><string>zh-Hans</string><key>CFBundleLocalizations</key><array><string>zh-Hans</string><string>en</string></array>
<key>CFBundleShortVersionString</key><string>0.1</string><key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>14.0</string><key>LSUIElement</key><true/><key>NSHighResolutionCapable</key><true/>
</dict></plist>
P
# SIGN is set by share.sh: a "Developer ID Application" certificate, for copies other people open. Otherwise the app carries no name
if [ -n "$SIGN" ]; then codesign --force --options runtime --timestamp --sign "$SIGN" "$APP"; else codesign --force --options runtime --sign - "$APP"; fi
rm -rf "$OUT"; mv "$APP" "$OUT"; echo "Built $OUT"
