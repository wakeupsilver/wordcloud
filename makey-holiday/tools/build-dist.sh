#!/bin/sh
# Assemble the publishable arcade into dist/ (only what the pages load).
set -e
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/play/kit dist/play/games dist/shared dist/fonts
cp index.html games.html og-image.jpg dist/
cp play/index.html play/host.js play/host.css dist/play/
cp play/kit/kit.js play/kit/stage25d.js play/kit/festive.js dist/play/kit/
for g in holiday-world jingle-jam chimney-drop tree-trim-duel midnight-launch robo-reindeer north-pole-post cocoa-count; do
  cp play/games/$g*.js dist/play/games/
done
cp shared/*.js shared/*.css shared/*.svg dist/shared/
cp fonts/*.woff2 fonts/OFL-*.txt dist/fonts/
cp -R vendor dist/vendor
find dist -type f | sort
