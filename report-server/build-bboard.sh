#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
source_root=../external/bboard
# Fail before compiling if the pinned upstream source has changed.
node --input-type=module - "$source_root" <<'JS'
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=process.argv[2],pin=JSON.parse(fs.readFileSync(path.join(root,'UPSTREAM.json'),'utf8'));
const actual=createHash('sha256').update(fs.readFileSync(path.join(root,pin.source))).digest('hex');
if(actual!==pin.sha256)throw Error('Upstream BBoard source hash mismatch');
console.log('Unmodified upstream BBoard @ '+pin.commit);
JS
run_dir=$(mktemp -d ../nightport-scenario-run-XXXXXX)
compact compile +0.31.0 "$source_root/contract/src/bboard.compact" "$run_dir/managed"
node project-cli.mjs inspect --managed "$run_dir/managed" > "$run_dir/inspection.json"
node project-cli.mjs init --managed "$run_dir/managed" --tests "$run_dir/tests.draft.json" --name external-bboard
node project-cli.mjs pack --managed "$run_dir/managed" --tests "$source_root/mobile.tests.json" --out "$run_dir/bundle"
node check-bboard-reference.mjs "$run_dir/bundle"
printf '%s\n' "$(realpath "$run_dir/bundle/manifest.json")" > ../external/bboard/last-manifest.txt
echo 'Bundle ready. Start existing CLI with:'
echo 'nightport run --manifest "$(cat ../external/bboard/last-manifest.txt)"'
echo 'Add --usb for USB instead of ngrok. Same APK; no rebuild.'
