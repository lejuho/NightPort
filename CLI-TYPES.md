# External projects and typed witnesses

`inspect`, `init` and `pack` now accept supported no-argument typed witnesses,
including nested Merkle paths. The existing `uint8` and `counter-uint8` providers
remain available only for compiler `Uint<8>` results. Witness arguments are supported
through [restricted synchronous modules](WITNESS-MODULES.md), with optional
[generated drafts](WITNESS-ADAPTER-INIT.md). Network callbacks, host APIs and
cross-contract calls remain unsupported.

`compiler-types.mjs` reads compiler metadata without rounding Uint64 bounds.
The CLI checks argument types and witness result shapes; witness validation is
shared with `prepare-bundle` and `pack-compiled`, which invoke the existing runner
input validators. Bytes/vector lengths, struct fields and integer bounds must
match the compiler. Runtime node/depth/size limits still apply.

`init` outputs `kind: "TODO"`, `valueShape` and supported witness kinds. Shapes
are editing guidance, not runnable values. Replace the complete TODO object
with a valid input or witness specification. No secret, root, path or expected
business outcome is guessed. Pack rejects unfinished TODOs.

```json
{"kind":"typed","value":{"kind":"bytes","hex":"0001feff"}}
```

This example requires a Bytes<4> witness. It is not a value for a Bytes<32> path.

```bash
nightport inspect --managed /absolute/path/to/managed
nightport init --managed /absolute/path/to/managed --tests ./mobile.draft.json --name my-contract
# Edit mobile.draft.json: replace TODO input/witness objects.
nightport pack --managed /absolute/path/to/managed --tests ./mobile.draft.json --out ./new-mobile-bundle
nightport run --manifest ./new-mobile-bundle/manifest.json
```

한국어: 실행기가 이미 지원하던 typed witness를 프로젝트 가져오기 단계에서도
받습니다. `valueShape`는 작성 안내이며 실행값이 아닙니다. TODO 전체를 실제
테스트값으로 바꿔야 합니다. 회로의 업무 조건을 어기는 테스트값도 타입 자체는
올바르게 작성해야 합니다. 타입이 잘못된 값은 폰으로 전송하기 전에 거절합니다.

No Android/native code changes or APK rebuild are required. Compiler/runtime/SDK
versions remain pinned. Packaging success is not execution or proof verification.
