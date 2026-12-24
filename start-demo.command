#!/bin/sh
# Mac and Linux. On a Mac you can double-click this file.
cd "$(dirname "$0")" || exit 1
if ! node -e 'process.exit(+process.versions.node.split(".")[0]>=22?0:1)' 2>/dev/null; then
  echo "Install Node.js 22 or later from https://nodejs.org and run this again."
  exit 1
fi
npx --yes pnpm@10.28.0 install --frozen-lockfile && exec node scripts/demo.mjs "$@"
