#!/bin/sh
# Builds Lookalike.app for this Mac. Needs Xcode's command line tools; nothing is downloaded.
set -e
cd "$(dirname "$0")"
APP=dist/Lookalike.app
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -swift-version 5 -target "$(uname -m)-apple-macosx14.0" Sources/*.swift -o "$APP/Contents/MacOS/Lookalike"
cp -R web "$APP/Contents/Resources/web"; rm -f "$APP/Contents/Resources/web/test.html"
cat > "$APP/Contents/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Lookalike</string><key>CFBundleExecutable</key><string>Lookalike</string>
<key>CFBundleIdentifier</key><string>local.lookalike.cat</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.1</string><key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>14.0</string><key>LSUIElement</key><true/><key>NSHighResolutionCapable</key><true/>
</dict></plist>
P
codesign --force --sign - "$APP"
echo "Built $APP"
