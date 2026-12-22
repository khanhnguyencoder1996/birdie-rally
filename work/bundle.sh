#!/bin/bash
# bash work/bundle.sh lab|main
cd "$(dirname "$0")/.."; T3=E:/roblox-shorts/third_party/three_pkg/package
node E:/tools/npm-global/node_modules/esbuild/bin/esbuild src/$1.js --bundle --format=esm --log-level=warning --alias:three/addons=$T3/examples/jsm --alias:three=$T3/build/three.module.js --outfile=work/$1.bundle.js
