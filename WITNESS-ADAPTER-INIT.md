# Witness adapter drafts / Witness 구현 골격

```bash
nightport init --managed ./actual/managed --tests ./tests/mobile.json --name demo --witness-module ./tests/mobile-witnesses.mjs
nightport doctor --managed ./actual/managed --tests ./tests/mobile.json
```

Both output paths are relative to the current working directory. The saved witnessModule reference is relative to the tests JSON. Neither file is overwritten; a collision rolls back files created by this invocation.
두 출력 경로는 현재 작업 폴더 기준입니다. 설정에 저장되는 witness 경로는 테스트 JSON 기준입니다. 기존 파일은 덮어쓰지 않습니다.

Without --witness-module, init retains its existing behavior. With it, each compiler witness gets a named function with context and ordered arg0, arg1 parameters, argument/result shape comments, and a throwing unfinished body. Circuit inputs and constructor inputs remain explicit TODOs. Constructor types and private state schemas cannot be inferred fully; inspect generated index.d.ts and your original witness implementation.
옵션을 지정하면 테스트 설정의 witness가 생성된 함수에 연결됩니다. 회로·생성자 입력 TODO, 초기 비공개 상태, 기대값은 직접 작성해야 합니다.

Implement each body, removing its NIGHTPORT_WITNESS_NOT_IMPLEMENTED throw. doctor and pack reject this marker even when no input TODO remains. Removing the marker alone does not validate witness logic; device execution is still required.

Return [nextPrivateState, value]. Uint and Field use bigint, Bytes uses Uint8Array, Boolean uses boolean, strings use string, arrays use Array, structs use plain objects. Keep persistent state in privateState, not closures. No automatic TypeScript conversion or host file/network/wallet access is provided. Supply deterministic test data instead of production secrets.
반환값은 [다음 비공개 상태, 회로에 전달할 값]입니다. 파일·네트워크·지갑 의존성은 테스트 데이터로 대체하거나 별도로 옮겨야 합니다. 기존 TypeScript를 자동 변환하지 않습니다.

Example only (replace with your business rule):
```js
export const witnesses = {
  nextCounter(context, arg0) {
    const next = BigInt(context.privateState.privateCounter) + arg0;
    return [{ ...context.privateState, privateCounter: next.toString() }, next];
  }
};
```

After editing: doctor → pack into a new directory → run → scan a new QR → check independent proofs, execution comparisons and assertions. No APK rebuild is required for this CLI feature. No new external contract's mobile compatibility is claimed by scaffold tests.
