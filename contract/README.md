# Counter contract

Universal "Hello World" of smart contracts, in Compact:

```compact
export ledger count: Counter;

export circuit increment(): [] {
    count.increment(1);
}
```

This is the original starter Counter and optional localnet workflow. NightPort
test sessions do not require a wallet, airdrop or on-chain deployment. For the
current supported flow, see [project CLI](../PROJECT-CLI.md) and
[release status](../RELEASE-STATUS.md).

## Toolchain (pinned)

| Layer | Version |
|---|---|
| `compactc` (compiler) | **0.31.0** |
| Language (`pragma language_version`) | **0.23.0** |
| `@midnight-ntwrk/compact-runtime` | **0.16.0** |

Mismatched versions surface as `language version X.Y.Z mismatch` at
compile time. The three numbers are intentionally independent — the
compiler binary, the source language, and the JS runtime each version
on their own cadence.

## Build the artifacts

The starter Gradle integration consumes `src/managed/counter/` — `contract/index.js` (contract
class), `keys/increment.prover`, `keys/increment.verifier`. NightPort QR sessions use their downloaded bundle instead; changing a supported test
bundle does not require rebuilding the app. Compile when you edit `counter.compact`.

```bash
# canonical: the Midnight devtools wrapper picks the right compactc
# version automatically (per the matrix). Same as `npm run compile`.
compact compile +0.31.0 src/counter.compact src/managed/counter

# or use the iterative dev loop (watch + auto-deploy)
mn dev .
```

## Verify against a localnet

```bash
mn localnet up                                      # if not running
mn airdrop 1000 --wallet dev-alice                  # fund a wallet
mn dust register --wallet dev-alice --network undeployed
mn contract deploy --managed src/managed/counter \
    --wallet dev-alice --network undeployed         # → address

mn contract state --address <addr> \
    --managed src/managed/counter \
    --wallet dev-alice --network undeployed         # count: 0

mn contract call --address <addr> --circuit increment \
    --managed src/managed/counter \
    --wallet dev-alice --network undeployed         # ✓

mn contract state --address <addr> \
    --managed src/managed/counter \
    --wallet dev-alice --network undeployed         # count: 1
```

## When the Compact toolchain bumps

The committed artifacts go stale. To upgrade:

1. `compact update` to install the new toolchain version.
2. `compact --version` and `compact compile --runtime-version` /
   `--language-version` to confirm the new triple.
3. Bump `engines.compactc` in this `package.json` to the new compiler.
4. Bump `@midnight-ntwrk/compact-runtime` dep to the new runtime.
5. Bump `pragma language_version` in `counter.compact` to the new
   language version.
6. `rm -rf src/managed/counter && npm run compile`.
7. Re-verify with the localnet flow above.
8. Commit the regenerated artifacts.
