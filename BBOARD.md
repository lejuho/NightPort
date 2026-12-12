# External BBoard integration

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


Uses the unchanged `contract/src/bboard.compact` from
https://github.com/kuiralabs/example-bboard-android at commit
`3c252b3e30c099caaa3f4f35a81e60bd6d957703`. Source attribution and Apache-2.0
license are preserved in `external/bboard`. `UPSTREAM.json` pins its SHA-256.

No Android code, SDK or native verifier changes. The existing CLI is used.
The importer now separates pure non-proof helpers from impure proof circuits,
and recognizes the compiler's actual Opaque metadata (`tsType: string`).
The script converter also preserves compiler-emitted `export var` enum declarations.
The generated JS remains intact, including BBoard's `publicKey` helper.
Only post/takeDown proving artifacts are copied.

## Run (WSL Ubuntu-24.04)

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/report-server || exit 1
node --test bboard.test.mjs compiler-types.test.mjs project-cli.test.mjs
bash build-bboard.sh && nightport run --manifest "$(cat ../external/bboard/last-manifest.txt)"
# For USB, add --usb; the launcher configures ADB reverse automatically.
```

Scan the new QR with the existing NightPort APK. Both cases must run in one
session, carrying the posted state into takeDown. Do not rebuild the APK.

```bash
node summarize-suites.mjs
node check-bboard.mjs
```

Expected: 2/2 PASS, 2 independently verified call proofs, 2 execution comparisons
MATCH; sequence 1 -> 1 -> 2. The same synthetic 32-byte witness key authorizes
post and takeDown. The message includes Korean and emoji.

## What the preflight checks

The actual generated BBoard code runs against the official Node runtime.
The checker asserts vacant/occupied/vacant, message presence and value,
owner derivation, exact returned text and sequence. It also compares its
proofData to NightPort's ordinary reference worker and repeats the reference
execution to check determinism. Compilation or preflight failure stops before
starting a session.

Mobile execution comparison includes proof input/output and transcripts;
the explicit mobile ledger snapshot contains only sequence. Enum, Maybe and
Bytes ledger snapshots are not claimed supported by this integration.
The PC proof verification and the device-reported execution comparison are
separate checks; the latter is not cryptographic transaction binding.

The original BBoard assertions are unchanged. This first integration tests
successful post/takeDown only, not expected rejection of its free-text errors.
NightPort does not test BBoard's wallet UI, identity onboarding, transaction
balancing/signing or on-chain submission. This is not a full application E2E.
