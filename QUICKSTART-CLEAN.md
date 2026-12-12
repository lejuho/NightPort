# Clean WSL USB quickstart

[한국어와 전체 명령](QUICKSTART-CLEAN.ko.md)

This is a maintainer source-build reproduction, not the npm installation path.
Use [First PASS](FIRST-PASS.md) for CLI rc.4 with prebuilt rc.2 components. This
procedure uses the existing phone APK and Windows ADB, not a reproducible Android
build. Every reproduction needs its own new session; see [release evidence](RELEASE-STATUS.md).

1. Start from the intended committed source revision. Review and commit any intended source changes. Do not commit generated artifacts or secrets. Run `scripts/export-clean-source.ps1 -OutDirectory <new-directory>` in PowerShell. It refuses a dirty checkout or a commit missing required input files, and exports only HEAD plus its revision.
2. In PowerShell run `wsl --install Ubuntu-24.04 --name NightPort-Clean`. Create a normal Linux user. Existing Ubuntu distributions remain unchanged; do not clone/export their filesystems, switch the default distro, or unregister them. If the name already exists, investigate before proceeding. Enter using `wsl -d NightPort-Clean`.
3. In the new distro, install tools:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git build-essential pkg-config libssl-dev unzip
curl -fsSLo /tmp/nightport-nvm-install.sh https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh
bash /tmp/nightport-nvm-install.sh
export NVM_DIR="$HOME/.nvm"
source "$NVM_DIR/nvm.sh"
nvm install 22.23.5
nvm alias default 22.23.5
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs -o /tmp/nightport-rustup.sh
sh /tmp/nightport-rustup.sh -y --profile minimal
source "$HOME/.cargo/env"
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh -o /tmp/nightport-compact-install.sh
sh /tmp/nightport-compact-install.sh
export PATH="$HOME/.local/bin:$PATH"
compact update 0.31.0
```

Rust and the Compact manager use their installation-time versions; the setup receipt records them. Node and the compiler use the versions tested by this project. No ngrok account is required. Do not import prior caches or node_modules. Failed retries can reuse downloads; distinguish them from the initial attempt.

4. Extract the exported source into a NEW Linux-home directory:

```bash
read -r -p 'Export directory (WSL path): ' archive_dir
mkdir "$HOME/NightPort-clean" || exit 1
tar -xf "$archive_dir/source.tar" -C "$HOME/NightPort-clean"
cp "$archive_dir/SOURCE_REVISION" "$HOME/NightPort-clean/SOURCE_REVISION"
cd "$HOME/NightPort-clean" || exit 1
bash scripts/setup-clean-wsl.sh
bash scripts/reproduce-bboard.sh "$HOME/bboard-clean-01" usb
```

Setup installs npm dependencies from the lockfile, links the CLI, and builds the PC verifier with Cargo.lock. It never installs/rebuilds the phone APK. `clean-setup.json` records build versions and lockfile hashes; it does not certify isolation or proof validity.

5. Stop old QR servers using Ctrl+C. Connect and authorize the phone. The source
launcher configures ADB reverse automatically; use `--serial` for multiple devices.
If discovery fails, set `NIGHTPORT_ADB` to the Windows adb.exe WSL path. Run:

```bash
cd "$HOME/bboard-clean-01" || exit 1
nightport run --manifest ./bundle/manifest.json --usb
```

Scan the NEW QR. If downloads fail, check Windows localhost forwarding to the new WSL server. ADB reverse confirmation does not guarantee Windows-to-WSL network reachability.

6. Read the automatic summary, confirm the phone result, then Ctrl+C. In the same
terminal, optional detailed source regression checks for the NEW session only:

```bash
cd "$HOME/NightPort-clean/report-server" || exit 1
nightport history
read -r -p 'New session UUID: ' session
node check-bboard-external.mjs "reports/verified/$session/summary.json"
node check-assertions.mjs "reports/verified/$session/summary.json"
nightport diagnose --session "$session" --out "$HOME/clean-bboard-diagnostics.json"
cat ../clean-setup.json
```

Completion: 2 independently verified proofs, 3 execution matches, 9 assertions, and the expected non-owner rejection with rollback. No on-chain submission. Do not select reports from the old checkout.

Sources: [WSL](https://learn.microsoft.com/windows/wsl/basic-commands), [Ubuntu named instances](https://ubuntu.com/wsl/docs/stable/howto/manage-and-configure/), [nvm](https://github.com/nvm-sh/nvm), [Rust](https://rustup.rs), [Compact](https://docs.midnight.network/getting-started/installation).
