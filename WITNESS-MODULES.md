# Portable JavaScript witnesses

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


NightPort can package a project's synchronous JavaScript witness functions and run
the same source in Node and Android QuickJS. Existing typed constants and counter
witnesses continue to work. Module functions may take Compact witness arguments.

In the test configuration:

```json
{
  "schema": 1,
  "name": "my-contract",
  "witnessModule": "./witnesses.mjs",
  "cases": [{
    "id": "normal",
    "circuit": "advance",
    "args": [{"kind":"uint64","value":"1"},{"kind":"uint64","value":"1"}],
    "witnesses": {"nextCounter":{"kind":"module","export":"nextCounter"}},
    "expect": {"outcome":"prove"}
  }]
}
```

The module path is resolved relative to this JSON file, not the terminal's working
directory. An explicit absolute path also works. The module is read at pack time;
editing it later requires a new bundle. Its adapted source is embedded in the
contract JS artifact, so the existing QR bundle hash and file hash cover it.
The compiler's generated contract and key files in the source project are not edited.

```js
export const witnesses = {
  nextCounter({privateState}, delta) {
    const next = BigInt(privateState.privateCounter ?? '0') + delta;
    return [{...privateState, privateCounter: next.toString()}, next];
  }
};
```

The contract witness `nextCounter(delta: Uint<8>): Uint<8>` receives the actual
argument supplied by the circuit, as a BigInt. The function returns
`[nextPrivateState, witnessValue]`. Generated Compact code validates the returned
witness value against its type. The private state is retained by sequential
scenarios and restored after an expected rejection. Isolated cases start fresh.

## Supported source contract

- One UTF-8 JS file, at most 64 KiB, with exactly `export const witnesses = ...`.
- Helpers and constants in the same file are allowed. Export at most 16 functions.
- Synchronous functions only: no imports, async functions, promises, Node APIs,
  network calls, clocks, random values, or platform-specific globals.
- Use privateState for persistent state. A fresh module closure is created for
  **each witness invocation**, on both platforms. Module-level mutable variables
  are not a persistence mechanism.
- Compact argument/result types supported by the existing CLI are accepted;
  module witnesses can take up to 16 arguments. Typed constant witnesses remain
  limited to zero arguments.
- Returned private state supports plain objects, arrays, strings, Boolean, null,
  safe integers, BigInt and Uint8Array. Limits: nesting 16, 4096 nodes, 256 array
  entries, 64 object properties, 16384 string code units, 4096 bytes per byte array.
- Existing scalar `scenario.privateFields` assertions still apply. They do not
  become a complete private-state snapshot or a proof of private-state contents.

This is a portable adapter for **trusted project code**, not a security sandbox
or a full JS/TypeScript bundler. Source rejection uses conservative syntax/API
checks (including comments/strings); it is not a proof that arbitrary code is
deterministic. Modules with dependencies need a separate import-free adapter or
preparation step. No witness source or code is supplied through CLI argument strings.

## Demo and validation

The example at `report-server/examples/witness-module/` passes a delta to a JS
counter witness, carries private state, rejects a wrong expected result, then
continues from the last accepted state. It uses the ordinary project CLI.

| Case | Delta | Expected witness value | Accepted private counter | Public calls |
|---|---:|---:|---:|---:|
| one | 1 | 1 | 1 | 1 |
| six | 5 | 6 | 6 | 2 |
| rejected | 1 | 99 (intentional error) | 6 (attempt 7 rolled back) | 2 |
| after | 2 | 8 | 8 | 3 |

The released rc.2 APK/verifier include module witnesses. For source-level verifier
changes only, rebuild with the commands below and select the new binary explicitly
using NIGHTPORT_NATIVE_VERIFIER. Otherwise skip Cargo and run the fixture commands.
In WSL Ubuntu-24.04, from the project root:

```bash
export CARGO_TARGET_DIR="$HOME/.cache/nightport-native-verifier/target"
cargo test --manifest-path native-verifier/Cargo.toml --release witness_modules
cargo build --manifest-path native-verifier/Cargo.toml --release
cd report-server
node --test witness-module.test.mjs
bash build-witness-module.sh
nightport run --manifest "$(cat reports/last-module-manifest.txt)"
```

Use `--usb` on the last command for USB. After scanning the QR:

```bash
node summarize-suites.mjs
node check-assertions.mjs
```

Completion: 4/4 PASS, 3 independent proofs, 1 expected device rejection,
4 PC execution comparisons MATCH, 6 declared result/ledger assertions PASS.
The rejection must show `NIGHTPORT_MODULE_COUNTER`; the final accepted private
counter must be 8. No fixture-specific report checker is required.

Independent proof verification remains separate from device-reported execution,
ledger and private-state observations. This does not add on-chain submission,
transaction binding for observations, or support for arbitrary network witnesses.

## 한국어

테스트 JSON의 `witnessModule`에 파일 경로를 지정하고, witness 설정에
`{"kind":"module","export":"함수이름"}`을 적습니다. 함수는
`(context, ...회로가_전달한_인자)`를 받아 `[다음 비공개 상태, 반환값]`을 반환합니다.
PC와 폰에서 같은 소스를 실행하므로 개발자의 계산 로직을 JSON 상수로 다시
작성할 필요가 줄어듭니다.

이번 지원 범위는 의존성 없는 동기 JS 파일입니다. TypeScript, 외부 import,
RPC/파일 접근, 비동기 witness까지 자동으로 가져오는 기능은 아닙니다. 상태는
모듈 전역 변수가 아니라 `context.privateState`로 이어가야 합니다.
모듈 코드는 번들의 JS에 포함돼 해시 검사 대상이 됩니다.

예제는 비공개 카운터를 1, 6으로 변경한 뒤 잘못된 호출에서 7을 시도합니다.
이 호출은 거절돼 6으로 복구되고, 마지막 호출은 8을 반환해야 합니다.
rc.2 APK·검증기를 그대로 사용할 수 있습니다. Cargo 빌드는 소스 변경 시에만 필요합니다.
