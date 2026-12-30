#!/bin/sh
# Draws the app icon and packs it into icon/Pawpoint.icns. Only needed when the icon changes; build.sh uses the packed file.
# $1 is the page runner used for the tests, which loads web/ and saves the picture a script returns.
set -e
cd "$(dirname "$0")/.."; RUN="${1:-build/pawpoint}"; T=$(mktemp -d); S="$T/Pawpoint.iconset"; mkdir "$S"
for i in 0 1; do (echo "window.ICON=$i;"; cat icon/draw.js) > "$T/$i.js"; "$RUN" --script "$T/$i.js" "$T/$i.png" >/dev/null & done; wait
size() { sips -z "$2" "$2" "$T/$1.png" --out "$S/icon_$3.png" >/dev/null; }
size 1 64 32x32@2x      # nothing smaller: macOS puts a grey tile round tiny icons whose edges it cannot match, and scales this one well
size 0 128 128x128; size 0 256 128x128@2x; size 0 256 256x256; size 0 512 256x256@2x; size 0 512 512x512; size 0 1024 512x512@2x
iconutil -c icns "$S" -o icon/Pawpoint.icns; cp "$T/0.png" icon/icon.png; rm -r "$T"; ls -l icon/Pawpoint.icns | awk '{print "Made", $NF, $5, "bytes"}'
