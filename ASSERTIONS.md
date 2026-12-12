# Expected return and ledger values

> Current baseline: CLI rc.5 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.5 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


Cases may declare `expect.result` and `expect.ledger` alongside `outcome: "prove"`.
These checks require `executionComparison: {"mode":"proof-data-v1"}` in the packed manifest.
The project CLI enables execution comparison when packaging tests.

```json
{
  "outcome": "prove",
  "result": {"kind": "string", "value": "Hello BBoard / 안녕하세요 🌙"},
  "ledger": {
    "state": {"kind": "enum", "value": 0},
    "message.is_some": {"kind": "boolean", "value": false},
    "sequence": {"kind": "uint", "value": "2"}
  }
}
```

Ledger paths address exported ledger fields after the call; dotted paths access nested
objects such as `Maybe` fields. Supported values: `uint` (BigInt decimal string),
`enum` (nonnegative JavaScript numeric ordinal), `boolean`, `string`, `bytes` (lowercase
hex), `array` (`items`), `struct` (`fields`), and `null`. An empty Compact return is
`{"kind":"array","items":[]}`. A numeric enum ordinal is deliberately different
from a BigInt integer. Use assertions on exported values, not native handles or Map
methods. Map/Merkle queries still belong in circuits; this does not dump their full state.

Limits: 16 ledger paths, 8 path components, value nesting 8, 512 nodes, 64 array
items, 32 struct fields, 4096 string code units or bytes. Prototype and native-handle
paths are rejected. Missing fields and unsupported values fail, never silently pass.
Currently assertions are supported only on successful (`prove`) cases.

The APK collects observations after circuit execution, without changing its return
value or proof data. The PC independently runs the same inputs, then compares both
observations with the declared expected value. `result.json` contains `assertions.checks`
with the expected, PC and phone values. `summary.json` includes the assertion status.
Run `node check-assertions.mjs [path/to/summary.json]` for details; with no argument it
selects the latest suite that requested these checks and prints its path.

**Trust:** proof verification and value assertions are separate checks. The proof is
independently verified, while these observations are device-reported. This feature does
not cryptographically bind the observations to the verified transaction and performs no
on-chain submission. Old bundles remain supported; an old APK missing observations
cannot pass a bundle that requests them.

## BBoard example

`external/bboard/mobile.assertions.tests.json` adds 9 value assertions across `post`
and `takeDown`, using the unchanged upstream contract. Use the rc.2 APK.
In WSL Ubuntu-24.04, from `report-server`:

```bash
bash build-bboard.sh
manifest=$(cat ../external/bboard/last-manifest.txt)
run_dir=$(dirname "$(dirname "$manifest")")
node project-cli.mjs pack --managed "$run_dir/managed" \
  --tests ../external/bboard/mobile.assertions.tests.json \
  --out "$run_dir/assertion-bundle"
nightport run --manifest "$run_dir/assertion-bundle/manifest.json"
# Add --usb to use adb reverse instead of ngrok.
```

After scanning the new QR and completing both cases:

```bash
node summarize-suites.mjs
node check-assertions.mjs
```

Expected: 2 cases PASS, 2 independently verified proofs, 2 execution MATCH, 9 value
assertions PASS. Existing `check-bboard.mjs` is optional; the new verdict uses generic
expectations, not a BBoard-specific report checker.

## 한국어

`expect.result`는 회로 반환값, `expect.ledger`는 호출 후 원장 필드의 기대값입니다.
폰과 PC가 실제 값을 각각 수집하며, PC 서버가 두 값 모두 기대값과 일치하는지
판정합니다. 증명은 유효해도 기대값이 다르면 테스트는 FAIL입니다.
rc.2 APK는 이 관찰 기능을 포함합니다. 기대값 변경은 JSON만
수정하고 새 번들을 만들면 됩니다. 문자열·Bytes·배열·구조체·Boolean·정수·enum을
지원하며, 누락된 필드는 통과시키지 않습니다. `message.is_some`처럼 중첩 경로를
지정할 수 있습니다. 전체 Map/트리 덤프나 온체인 상태 검증 기능은 아닙니다.

이 비교는 기기가 보고한 값에 대한 검사입니다. 독립 검증된 증명과 관찰값 사이의
암호학적 연결까지 확인한 것으로 해석하지 마세요.
