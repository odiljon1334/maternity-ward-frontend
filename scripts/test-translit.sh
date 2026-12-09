#!/usr/bin/env bash
set -euo pipefail

test_output="$(mktemp -d)"
trap 'rm -rf "$test_output"' EXIT

./node_modules/.bin/tsc --pretty false --skipLibCheck --esModuleInterop --module commonjs --moduleResolution node --target ES2020 \
  --outDir "$test_output" lib/i18n/translit.ts tests/translit.test.ts

node --test "$test_output/tests/translit.test.js"
