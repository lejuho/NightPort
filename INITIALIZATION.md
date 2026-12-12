# Constructor arguments and initial private state

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


Test configurations accept an optional `initialization` object. Existing configurations
still default to no constructor arguments and an empty private-state object.

```json
{
  "initialization": {
    "constructorArgs": [
      {"kind":"bytes","hex":"0001feff"},
      {"kind":"uint64","value":"5"}
    ],
    "privateState": {
      "kind":"struct",
      "fields": {
        "privateCounter":{"kind":"uint64","value":"10"},
        "ready":{"kind":"boolean","value":true},
        "salt":{"kind":"bytes","hex":"0001feff"}
      }
    }
  }
}
```

Constructor arguments use the existing `uint64`, `field`, `boolean`, `bytes`, `string`,
`array`, and `struct` representations. Private state must have a typed struct at its
root; nested values use the same types. Arbitrary JavaScript strings are not accepted.
The legacy manifest value `initialPrivateState: "{}"` remains supported.

`nightport inspect` exposes `constructorArgCount` when it recognizes the pinned
compiler's generated arity check. `nightport init` creates explicit TODO constructor
arguments when needed. Packing validates typed data and constructor argument count.
It does **not** infer constructor parameter types from TypeScript declarations;
generated Compact code performs its exact type checks during PC reference execution.
Review `contract/index.d.ts` to fill the generated TODOs.

PC creates a constructor context from freshly decoded private values and invokes
`initialState(context, ...args)`. Android uses a small initialState adapter that
inserts the same typed expressions into its constructor context. This preserves
BigInt and Uint8Array, instead of reducing them to JSON numbers or plain arrays.
The scenario adapter is applied afterwards, so accepted state replaces the fresh
constructor state on later sequential steps.

## State lifetime

| Mode | Initialization |
|---|---|
| No `scenario` | Every case starts from newly constructed public/private state |
| Sequential scenario | First call starts from the configuration; later calls use accepted state |
| New suite/session | Starts from the configuration again |

This adds local initialization, not on-chain state import, deployment or constructor
proof verification. Existing independent verification still covers each tested circuit
call proof. Private-state observations remain device-reported comparisons; test-bundle
private state is visible to the test tooling and should contain test data.

## Demo

`mobile-contracts/initialized-counter.compact` accepts an owner (Bytes<4>) and a
limit (Uint<8>) in its constructor. Its JS witness starts from private counter 10,
checks the Boolean/Bytes values in private state, and adds the circuit's delta.

The rc.2 APK/verifier already support initialization; no rebuild is needed to run it.
From `report-server` in WSL Ubuntu-24.04:

```bash
node --test initialization.test.mjs
bash build-initialization.sh
nightport run --manifest "$(cat reports/last-initialization-sequential.txt)"
```

Scan the new QR. The sequential cases must return 11 then 13, with public calls
1 then 2. Both calls must have independent proof verification and PC execution MATCH.
The PC report also compares private counter transitions 10 -> 11 -> 13.

After completion, stop the server with Ctrl+C and run:

```bash
nightport run --manifest "$(cat reports/last-initialization-isolated.txt)"
```

Scan this QR. Both independent cases must return 11 with public calls 1. This checks
that mutation in the first case does not leak into the second case's initial state.

After each suite:

```bash
node summarize-suites.mjs
node check-assertions.mjs
```

Each suite: 2/2 PASS, 2 independently verified proofs, 2/2 execution MATCH and 8/8
value assertions. Assertions cover the return, calls, constructor owner, and limit.
Append `--usb` to `nightport run` to use USB instead of ngrok.

## 한국어

테스트 JSON의 `initialization.constructorArgs`에는 생성자 인자를,
`initialization.privateState`에는 초기 비공개 상태를 적습니다. 모두 기존 타입
태그를 재사용하며, 문자열 형태의 JS 코드는 받지 않습니다.

연속 시나리오는 초기값 10에서 시작해 11, 13으로 이어집니다. 별도 격리 번들의
두 케이스는 각각 10에서 시작하므로 둘 다 11을 반환해야 합니다. 초기화 설정을
바꿀 때는 새 번들만 만들면 됩니다. rc.2 APK는 이 기능을 포함합니다.

CLI는 생성자 인자 개수와 JSON 타입 형식을 검사하고, 정확한 Compact 타입은
PC 기준 실행에서 생성된 컨트랙트 코드가 검사합니다. 온체인 배포나 생성자
증명의 독립 검증을 추가한 기능은 아닙니다.
