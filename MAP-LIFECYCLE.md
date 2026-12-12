# Ledger Map lifecycle fixture

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


Additive test bundle for the existing sequential NightPort runner. No APK or
Rust verifier rebuild is needed. Existing map-insert tests remain available.

Nine calls: insert 7=42, read 7, insert 9=99, read both, update 7=84,
read both (84 and 99), remove 7, assert 7 absent, assert 9 still equals 99.
Map contents are checked inside Compact circuits; the displayed `steps` field
only counts calls. No generic Map enumeration/snapshot UI is added.

From report-server in WSL:

```bash
node --test map-lifecycle-report.test.mjs && bash build-map-lifecycle.sh
```

The build script first runs the compiled PC reference and three negative
controls: stale pre-update value, reading a removed key, and declaring a
present key absent. These are PC execution controls, not device proof tests.
Scan the QR; results appear automatically. After phone completion and Ctrl+C, optional detailed checks:

```bash
node summarize-suites.mjs
node check-map-lifecycle.mjs
```

Expected: 9 PASS, 9 independently verified call proofs, 9 execution comparisons
MATCH. This tests Map<Uint<64>, Uint<64>>, not every nested map or key/value type.
No on-chain submission or full ledger-transition verification.

The checks above validate this specific fixture. Re-run on new compiler/runtime/device
combinations; they do not certify all Map layouts.
