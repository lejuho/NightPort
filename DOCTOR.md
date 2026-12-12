# Project preflight / 프로젝트 실행 전 검사

Run from your own project; all input paths are relative to the current directory.
현재 프로젝트에서 실행하세요. 경로는 현재 디렉터리 기준입니다.

```bash
nightport inspect --managed ./actual/managed
nightport init --managed ./actual/managed --tests ./tests/mobile.json --name my-contract
# Edit every TODO, expected outcome, initialization and witness configuration.
nightport doctor --managed ./actual/managed --tests ./tests/mobile.json
nightport doctor --managed ./actual/managed --tests ./tests/mobile.json --json
nightport doctor --managed ./actual/managed --tests ./tests/mobile.json --lang ko
nightport pack --managed ./actual/managed --tests ./tests/mobile.json --out ./mobile-bundle
nightport run --manifest ./mobile-bundle/manifest.json
```

Replace actual/managed with an existing compiled output directory. init never overwrites files.
예시 경로를 실제 컴파일 산출물 경로로 바꾸세요. init은 기존 설정을 덮어쓰지 않습니다.

Exit 0 / READY_FOR_DEVICE_TEST means static packing checks passed. Exit 1 / BLOCKED means a check failed.
The doctor uses an automatically removed temporary bundle and never executes contract or witness source.
It checks the pinned Compact 0.31.0/runtime 0.16.0 metadata, artifact presence/size, argument/witness shapes, initialization arity and the existing manifest/packer rules.
It does not verify key correctness, installed APK/bridges, constructor exact types or module exports at runtime.
Runtime requirements cannot be fully inferred from metadata; device tests remain mandatory.

종료 코드 0은 정적 검사 통과이며 모바일 호환성 보증이 아닙니다. 종료 코드 1이면 FAIL 항목을 수정하세요.
임시 번들은 자동 삭제하며 컨트랙트와 witness 코드는 실행하지 않습니다.
설치된 APK·브리지, 실제 증명, 메모리 사용량과 온체인 동작은 별도로 확인해야 합니다.
생성자 인자의 정확한 타입과 witness 함수 존재·반환값도 실행 단계에서 확인합니다.

After scanning a fresh QR and running, rc.5 shows the summary in the same terminal.
Use `nightport report --session UUID` later. Source-only `check-assertions.mjs` is optional for detailed regression checks.
정상 케이스는 독립 검증·실행 비교·요청한 값 검사를 확인하세요. 예상 거절은 기기 관찰이며 암호학적 증명 검증이 아닙니다.
