#!/bin/sh
set -e
cd "$(dirname "$0")"
mkdir -p dist/fonts
npx esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile=dist/app.js
cp index.html dist/index.html
cp assets/icon.png dist/icon.png
cp assets/splash.jpg dist/splash.jpg
for w in 700 900; do for s in arabic latin; do cp node_modules/@fontsource/cairo/files/cairo-$s-$w-normal.woff2 dist/fonts/cairo-$s-$w.woff2; done; done
mkdir -p dist/gifts && cp -r assets/gifts/* dist/gifts/
mkdir -p dist/cards && cp assets/cards/* dist/cards/
mkdir -p dist/shayeb && cp assets/shayeb/* dist/shayeb/
mkdir -p dist/ui && cp -r assets/ui/* dist/ui/
mkdir -p dist/dict && cp assets/dict/* dist/dict/
