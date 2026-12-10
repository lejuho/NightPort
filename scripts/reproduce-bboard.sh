#!/usr/bin/env bash
set -euo pipefail
if [[ $# -ne 2 || ( "$2" != usb && "$2" != ngrok ) ]]; then
  echo 'Usage: bash scripts/reproduce-bboard.sh <new-project-directory> usb|ngrok' >&2
  exit 1
fi
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
destination=$1
transport=$2
command -v nightport >/dev/null || { echo 'nightport not found. Link the CLI in report-server first.' >&2; exit 1; }
nightport doctor --environment --transport "$transport" --compile
project=$(node "$root/scripts/prepare-bboard-fresh.mjs" "$destination")
cd -- "$project"
compact compile +0.31.0 src/bboard.compact managed
nightport inspect --managed ./managed > inspection.json
nightport doctor --managed ./managed --tests ./mobile.tests.json --json > project-check.json
nightport pack --managed ./managed --tests ./mobile.tests.json --out ./bundle
printf '\nFresh project: %s\nCompilation and packing finished. Mobile proving has NOT run.\n' "$project"
if [[ "$transport" == usb ]]; then
  echo 'Before starting: configure adb reverse tcp:8787 tcp:8787 for your phone.'
  printf 'cd %q && nightport run --manifest ./bundle/manifest.json --usb\n' "$project"
else
  printf 'cd %q && nightport run --manifest ./bundle/manifest.json\n' "$project"
fi
echo 'Scan the NEW QR. Use the NEW session UUID for report validation; do not select an old PASS report.'
