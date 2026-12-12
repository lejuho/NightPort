# NightPort 입력과 witness

CLI rc.4와 APK·검증기 rc.2에서 사용하는 입력 안내입니다.
[설치](FIRST-PASS.ko.md) · [전체 프로젝트 흐름](PROJECT-CLI.md) · [배포 상태](RELEASE-STATUS.md)

정수는 정밀도 손실을 막기 위해 10진 문자열로 전달합니다. 예를 들어 `add(amount)`가
Uint 입력과 `localSecret` Uint<8> witness를 요구한다면:

```json
{
  "id": "normal",
  "circuit": "add",
  "args": [{"kind":"uint64","value":"5"}],
  "witnesses": {"localSecret":{"kind":"uint8","value":"42"}},
  "expect": {"outcome":"prove"}
}
```

이 값은 예시이며 컨트랙트의 실제 타입·업무 조건에 맞춰 바꿔야 합니다.
`init`이 만든 TODO 전체를 유효한 설정으로 교체한 뒤 doctor → pack → run을 실행합니다.
패키징 후 원본 설정을 수정해도 기존 번들이 자동 갱신되지는 않습니다.

- [TYPES.md](TYPES.md): uint64, field, boolean, bytes, string, array, struct.
- [CLI-TYPES.md](CLI-TYPES.md): typed witness와 컴파일러 타입 검사.
- [WITNESS-MODULES.md](WITNESS-MODULES.md): 인자를 받는 동기 JS witness.
- [WITNESS-ADAPTER-INIT.md](WITNESS-ADAPTER-INIT.md): 구현 골격 생성과 수정.
- [INITIALIZATION.md](INITIALIZATION.md): 생성자와 초기 private state.
- [SUITES.md](SUITES.md), [SCENARIO.md](SCENARIO.md): 여러 케이스와 상태 전달.
- [REJECTIONS.md](REJECTIONS.md), [ASSERTIONS.md](ASSERTIONS.md): 거절과 기대값.

입력/witness는 번들에 들어가 PC와 폰에서 읽힙니다. witness 출력도 PC에 전송될 수
있으므로 운영 비밀 대신 테스트 값을 사용하세요. 실행 비교 MATCH는 보고된 실행의
일치이며, 제출된 증명에 모든 관찰값이 암호학적으로 묶였다는 뜻은 아닙니다.
