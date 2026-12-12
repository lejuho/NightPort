# Official Hello World compatibility test

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


Source: https://github.com/midnightntwrk/example-hello-world/blob/main/README.md

`mobile-contracts/hello-world.compact` is the complete Compact block from that README, retrieved 2026-12-08, without logic changes. The upstream repository is Apache-2.0 licensed. This is a documentation example, not a deployed third-party application. Compiler 0.31.0 is selected for NightPort's pinned runtime 0.16.0; no upstream dependency install scripts are executed.

New argument representation: `{"kind":"string","value":"Hello NightPort"}`. Strings preserve Unicode and are never treated as JavaScript code. Each string is limited to 4096 UTF-8 bytes. Lone UTF-16 surrogates are rejected consistently in PC and Android. Strings inside arrays/structs use the same rules. String witnesses are also supported through typed/module witnesses; see [CLI-TYPES.md](CLI-TYPES.md).

The suite tests empty, ASCII, Korean, emoji, escaping and ASCII again. Every case starts from a fresh contract state. All six expect proof generation; none are expected-rejection cases. Target: 6/6 PASS, 6 independently verified proofs, 6/6 execution MATCH.

These outcomes confirm proof validity and agreement between the PC reference and phone-reported execution data. They do not establish an on-chain state transition, cryptographic binding of the reported execution to the submitted proof, or independent verification of persistent state.

From the source checkout root in WSL, run
`node scripts/dev-session.mjs --fixture hello --usb`. This compiles with the pinned
Compact toolchain and starts the session. Use the rc.2 APK/verifier without rebuilding.
Input validation tests are distinct from actual device proof tests.
