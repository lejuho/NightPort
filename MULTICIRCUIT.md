# NightPort: one bundle, multiple circuits

> Current baseline: CLI rc.5 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.5 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


This extension selects a circuit by each case's `circuit` field throughout
packing, Android execution, key installation, upload validation and native
verification. The bundle retains every circuit descriptor and artifact.
The released native adapter is version 5; rc.2 APK/verifier already support this.

## First fixture

`mobile-contracts/multi-counter.compact` exposes `increment()` and
`add(n: Uint<16>)`. The suite runs increment, add(5), add(0), add(65535),
increment again, with one QR and no APK replacement between cases.
Each case starts from fresh constructor state. These are independent tests,
not a sequence accumulating a shared counter.

## Source fixture execution

From the checkout root in WSL, with Compact 0.31.0 and the released APK/verifier:

```bash
node scripts/dev-session.mjs --fixture multicircuit --usb
```

Results appear in the same terminal. After phone completion and Ctrl+C, optional
fixture-specific regression checks run from `report-server`:

```bash
node check-multicircuit.mjs
```

Expected suite: 5/5 PASS, 5 independent verifications, 5/5 execution MATCH.
The summary now includes circuitId. The control script selects the newest
multi-counter summary and requires PASS. It re-verifies one real proof per
circuit, then swaps transactions and verifier keys in temporary copies:
two baselines must pass and four substitutions must fail. Wrong keys have
their index hashes updated deliberately to exercise cryptographic verification,
not just file-integrity rejection. The original report files are preserved.
Results are saved as `cross-circuit-controls.json` beside the summary.
An explicit summary path and verifier binary may be passed as arguments.

## Scope and limits

- Pinned compactc 0.31.0, runtime 0.16.0, Kuira 0.1.0-alpha05.
- 1–16 exported proof-bearing impure circuits and 1–16 cases.
- This fixture uses fresh state per case. Sequential state and constructor inputs
  are supported separately; see [scenarios](SCENARIO.md) and [initialization](INITIALIZATION.md).
- Cross-contract calls, asset transfers and on-chain submission are unsupported.
- Typed and restricted module witnesses are supported; see [witnesses](CLI-TYPES.md).
  Each case still supplies the compiler's full witness-name set.
- Native verification proves validity of the selected contract-call proof.
  It does not verify the whole ledger transition, fees or signatures.
- PC/phone execution comparison is a comparison of reported execution data;
  it is not an additional cryptographic binding of that data to the transaction.

## Validation

The checker performs real re-verification when given real device reports and a native
binary. Mocked routing tests alone do not establish proof validity. Run this fixture
on each new runtime/device combination; see [release evidence](RELEASE-STATUS.md).
