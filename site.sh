#!/bin/sh
# Gathers the demo page into one folder that can be opened or hosted anywhere: dist/site
set -e; cd "$(dirname "$0")"; OUT=dist/site; mkdir -p "$OUT/web"
for f in lang model render motion persona coat presets sound brain; do cp "web/$f.js" "$OUT/web/"; done
cp site/site.css site/site.js site/sample-fatcat.jpg site/sample-coat.png "$OUT/"; sed 's#\.\./web/#web/#g' site/index.html > "$OUT/index.html"; echo "Open $OUT/index.html"
