# Official Hello World compatibility test

Source: https://github.com/midnightntwrk/example-hello-world/blob/main/README.md

`mobile-contracts/hello-world.compact` is the complete Compact block from that README, retrieved 2026-12-08, without logic changes. The upstream repository is Apache-2.0 licensed. This is a documentation example, not a deployed third-party application. Compiler 0.31.0 is selected for NightPort's pinned runtime 0.16.0; no upstream dependency install scripts are executed.

New argument representation: `{"kind":"string","value":"Hello NightPort"}`. Strings preserve Unicode and are never treated as JavaScript code. Each string is limited to 4096 UTF-8 bytes. Lone UTF-16 surrogates are rejected consistently in PC and Android. Strings inside arrays/structs use the same rules. Witness support remains fixed Uint<8>; string witnesses are not added.

The suite tests empty, ASCII, Korean, emoji, escaping and ASCII again. Every case starts from a fresh contract state. All six expect proof generation; none are expected-rejection cases. Target: 6/6 PASS, 6 independently verified proofs, 6/6 execution MATCH.

These outcomes confirm proof validity and agreement between the PC reference and phone-reported execution data. They do not establish an on-chain state transition, cryptographic binding of the reported execution to the submitted proof, or independent verification of persistent state.

Installation: run install.ps1 from Windows PowerShell, rebuild/install APK, then in WSL run `bash build-hello.sh` from report-server. Stop a previous port 8787 server first and use a new QR. The Rust verifier is unchanged.

The build requires the user's WSL Compact installation. WSL execution is unavailable from the assistant's restricted environment; source compilation and actual phone proving must be checked there. Input validation tests are distinct from end-to-end proof tests.
