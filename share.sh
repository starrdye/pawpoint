#!/bin/sh
# Makes the files to send to testers: dist/Pawpoint-app.zip and dist/Pawpoint-demo-page.zip
# With a "Developer ID Application" certificate the app is signed. With a saved login for Apple's check as well, named "pawpoint",
# it is sent to Apple, checked, and opens on other Macs without being blocked. "./share.sh local" leaves both out.
set -e; cd "$(dirname "$0")"; SIGN=""; CHECKED=""
[ "$1" = local ] || SIGN=$(security find-identity -v -p codesigning | sed -n 's/.*"\(Developer ID Application: [^"]*\)".*/\1/p' | head -1)
export SIGN; ./build.sh; ./site.sh; T=$(mktemp -d); mkdir "$T/Pawpoint" "$T/Pawpoint demo page"
if [ -n "$SIGN" ] && xcrun notarytool history --keychain-profile pawpoint >/dev/null 2>&1; then
  echo "Sending the app to Apple to be checked. This usually takes a few minutes."
  ditto -c -k --keepParent dist/Pawpoint.app "$T/check.zip"; xcrun notarytool submit "$T/check.zip" --keychain-profile pawpoint --wait | tee "$T/answer.txt"
  if ! grep -q "status: Accepted" "$T/answer.txt"; then echo "Apple did not accept it. Reasons: xcrun notarytool log <the id above> --keychain-profile pawpoint"; exit 1; fi
  xcrun stapler staple dist/Pawpoint.app; spctl --assess --type execute --verbose=2 dist/Pawpoint.app; CHECKED=yes
fi
cp -R dist/Pawpoint.app "$T/Pawpoint/"; cp -R dist/site/. "$T/Pawpoint demo page/"; NOTE="$T/Pawpoint/请先读我 READ ME FIRST.txt"
# A checked app needs no detour through System Settings, so those steps are swapped for the short ones
if [ -n "$CHECKED" ]; then awk '/^第一次打开/{while((getline l < "site/first-open.zh.txt")>0)print l;skip=1} /^OPENING IT THE FIRST TIME/{while((getline l < "site/first-open.en.txt")>0)print l;skip=1} /^$/{skip=0} !skip' site/how-to-open.txt > "$NOTE"; else cp site/how-to-open.txt "$NOTE"; fi
rm -f dist/Pawpoint-app.zip dist/Pawpoint-demo-page.zip
ditto -c -k --norsrc --keepParent "$T/Pawpoint" dist/Pawpoint-app.zip; ditto -c -k --norsrc --keepParent "$T/Pawpoint demo page" dist/Pawpoint-demo-page.zip
rm -r "$T"; ls -lh dist/*.zip
if [ -n "$CHECKED" ]; then echo "Signed and checked by Apple."; elif [ -n "$SIGN" ]; then echo "Signed, but NOT checked by Apple: other Macs will still block it once."; else echo "Not signed: other Macs will block it once."; fi
