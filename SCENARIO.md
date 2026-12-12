# Sequential state scenarios (v1)

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


The existing suite remains fresh-state-per-case by default. Add
`"scenario":{"mode":"sequential-v1","fields":["round"]}` to a tests.json
configuration and `"ledgerAfter":{"round":"6"}` to each case. Integer ledger
expectations are decimal strings; booleans and strings keep their JSON type.
All named fields must have an expectation at every step.

`examples/scenario-counter.tests.json` runs increment, add(5), increment.
Expected public ledger: 0 -> 1 -> 6 -> 7. Each step produces its own proof.

## Implementation

- PC reference runs the scenario in one worker, carrying public/private state.
- Android retains an independent native state clone between SDK executions.
  Each SDK invocation gets its own disposable clone. Private state is encoded
  and restored with explicit bigint/bytes/array/object tags.
- A bridge callback captures the post-state before the SDK releases its handles.
  It is test infrastructure, not an additional contract witness/proof input.
- Only after PC verification and execution/state comparison PASS is the pending
  state committed as the next step's input. Failures stop subsequent execution.
- Server rejects later uploads until all previous steps PASS. Unexecuted cases
  remain NOT_RUN, so a failed/stopped scenario cannot become a completed PASS.
- Retained and pending state handles are released when the scenario exits.

## Source fixture execution

From the checkout root in WSL, with Compact 0.31.0 and the released APK/verifier:

```bash
node scripts/dev-session.mjs --fixture scenario --usb
```

Results appear in the same terminal. After phone completion and Ctrl+C, optional
fixture-specific regression checks run from `report-server`:

```bash
node check-scenario.mjs
```

Expected: 3/3 PASS, 3 verified proofs, 3 execution/state MATCH, 0 -> 1 -> 6 -> 7.
To exercise fail-stop behavior, create a separate configuration with an argument
rejected by the circuit. PC reference generation rejects it before issuing a QR.
Unexpected device execution/proving/upload/comparison failures stop the run.

## Current limits

Pinned Compact 0.31.0/runtime 0.16.0/Kuira alpha05. No assets, cross-contract
calls or on-chain state imports. Constructor arguments use [initialization](INITIALIZATION.md);
expected-rejection steps use [sequential-v2 rollback](ROLLBACK.md), not sequential-v1. Non-asset zswap-local state is recreated each step.
Public assertions support integer, Boolean and string fields only. Private
state supports plain records, arrays, bigint, Uint8Array, null, safe integers,
strings and booleans; maps/classes/functions are rejected. This is an in-memory
session, with no resume after process death. Kuira state-handle integration is
version-specific and must be revalidated on SDK upgrades.

Proof validity is independently checked per call. Reported before/after fields
are compared with PC execution; they are not cryptographically bound to the
uploaded proof by this tool. It does not prove that a sequence was accepted by
the chain, nor check full ledger validity/fees/signatures.

## Validation

Check a new phone session for three independently verified proofs and matching state
observations. Mock state-pool tests do not establish native-handle behavior or proof validity.
See [release evidence](RELEASE-STATUS.md) for the validated BBoard sequential-v2 scenario.
