#!/usr/bin/env bash
set -euo pipefail
[[ "${WSL_DISTRO_NAME:-}" == NightPort-Clean ]] || { echo 'Run only inside the new NightPort-Clean WSL distribution.' >&2; exit 1; }
[[ $EUID -ne 0 ]] || { echo 'Use the normal Linux user, not root.' >&2; exit 1; }
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
case "$root" in /mnt/*) echo 'Extract the source into your Linux home, not a Windows mount.' >&2; exit 1;; esac
for tool in node npm cargo rustc compact; do
  command -v "$tool" >/dev/null || { echo "Missing $tool; follow QUICKSTART-CLEAN.ko.md or QUICKSTART-CLEAN.md" >&2; exit 1; }
  case "$(command -v "$tool")" in /mnt/*) echo "Refusing Windows/shared tool: $tool" >&2; exit 1;; esac
done
[[ -f "$root/report-server/package-lock.json" && -f "$root/native-verifier/Cargo.lock" ]] || { echo 'Lockfiles required.' >&2; exit 1; }
[[ ! -e "$root/clean-setup.json" ]] || { echo 'Setup receipt already exists; do not label a repeat as a first install.' >&2; exit 1; }
unset NODE_PATH CARGO_TARGET_DIR RUSTC_WRAPPER RUSTC_WORKSPACE_WRAPPER
export CARGO_HOME="$HOME/.cargo"
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cd "$root/report-server"
npm ci
npm link
cd "$root"
cargo build --release --locked --manifest-path native-verifier/Cargo.toml
nightport doctor --environment --transport usb --compile
node --input-type=module - "$root" <<'JS'
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=process.argv[2];
const version=(tool,args)=>execFileSync(tool,args,{encoding:'utf8'}).trim();
const sha=p=>createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
fs.writeFileSync(path.join(root,'clean-setup.json'),JSON.stringify({schema:1,status:'PC_BUILD_COMPLETE',distro:process.env.WSL_DISTRO_NAME,node:process.version,npm:version('npm',['--version']),rust:version('rustc',['--version']),compactManager:version('compact',['--version']),sourceRevision:fs.existsSync(path.join(root,'SOURCE_REVISION'))?fs.readFileSync(path.join(root,'SOURCE_REVISION'),'utf8').trim():null,lockfiles:{npm:sha('report-server/package-lock.json'),cargo:sha('native-verifier/Cargo.lock')},mobile:'NOT_RUN',note:'Records this build, not proof of environment isolation or APK reproducibility.'},null,2)+'\n',{flag:'wx'});
JS
echo 'PC build complete. Next: bash scripts/reproduce-bboard.sh "$HOME/bboard-clean-01" usb'
