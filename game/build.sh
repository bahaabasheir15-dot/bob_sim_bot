#!/bin/sh
set -e
cd "$(dirname "$0")"
mkdir -p dist/fonts
npx esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile=dist/game.js
cp index.html dist/index.html
mkdir -p dist/city && rm -f dist/city/kit.bin && cp assets/city/kit.json assets/city/kit.jpg dist/city/
mkdir -p dist/chars && cp assets/chars/chars.json dist/chars/
for m in msoldier rpm; do mkdir -p dist/$m; done; rm -rf dist/soldier
pack() { node -e "const f=require('fs');f.writeFileSync(process.argv[3],JSON.stringify({glb:f.readFileSync(process.argv[1]).toString('base64'),rig:JSON.parse(f.readFileSync(process.argv[2]))}))" "$1" "$2" "$3"; }
pack assets/msoldier/msoldier.glb assets/msoldier/rig.json dist/msoldier/msoldier.json
pack assets/rpm/avatar.glb assets/rpm/rig.json dist/rpm/rpm.json
mkdir -p dist/props && cp assets/props/props.json dist/props/
for w in 800 900; do for s in arabic latin; do cp node_modules/@fontsource/cairo/files/cairo-$s-$w-normal.woff2 dist/fonts/cairo-$s-$w.woff2; done; done
