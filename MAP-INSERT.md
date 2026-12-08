# Ledger Map insertion scenario

Uses the existing sequential runner, APK and verifier adapter 5. No Android or
native verifier changes are included. Requires the completed private-counter patch.

The real Compact ledger `Map<Uint<64>, Uint<64>>` stores key 7 / value 42, reads
it on the next call, stores key 9 / value 99, then checks both entries. Every
lookup is guarded by a membership assertion. Insertion also asserts absence
first: this fixture tests insertion, not replacing an existing entry.

`steps` is a public progress counter, NOT the contents or size of the Map.
Map values are checked by the circuits. No generic Map snapshot/iteration UI is
added. This does not establish support for nested Maps or all key/value types.

In WSL, from report-server:

```bash
bash build-map.sh
# Scan the new QR in the existing APK. In another terminal:
node summarize-suites.mjs
node check-map.mjs
```

Before QR serving, check-map-reference runs the compiled fixture through the
PC runtime, then asserts rejection for a lookup after state reset and for a
wrong expected value. These controls are PC execution tests, not phone proofs.

Completion: four independently verified phone call proofs, four PC/phone
execution comparisons MATCH, progress 0 -> 1 -> 2 -> 3 -> 4. No on-chain
submission or full ledger-transition verification is performed.

The patch creator could syntax-check scripts and test report validation locally.
Compact compilation, compiled-fixture controls and phone execution must be run
in the user's WSL/device environment.

API reference: https://docs.midnight.network/compact/reference/ledger-adt
This reference tracks newer releases; the build script explicitly uses 0.31.0.
