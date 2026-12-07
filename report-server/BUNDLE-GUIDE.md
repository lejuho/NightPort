# NightPort: 내 컨트랙트 테스트하기

이 안내는 NightPort Android 앱, PC report-server, 네이티브 검증기를 이미 설치한 개발자를 위한 것입니다. 새 PC의 전체 설치를 자동화하는 배포판은 아닙니다.

## 1. 고정 버전으로 컴파일

WSL에서 프로젝트의 Compact 파일을 컴파일합니다.

```bash
compact compile +0.31.0 path/to/contract.compact path/to/managed
```

지원 조합은 compactc 0.31.0 / compact-runtime 0.16.0 / Kuira 0.1.0-alpha05입니다. 다른 버전의 산출물에서 버전 문자열만 고쳐서 사용하지 마세요.

## 2. 테스트 설정

`examples/typed-counter.tests.json`은 이미 검증한 typed-counter용 6개 케이스입니다. 자신의 컨트랙트에 맞게 name, circuit, cases를 바꿉니다. 각 case는 id, circuit, args, witnesses, expect를 갖습니다. 정수는 정밀도 손실을 막기 위해 문자열로 씁니다.

| 값 | JSON 표현 |
|---|---|
| 정수 | `{"kind":"uint64","value":"5"}` |
| Boolean | `{"kind":"boolean","value":true}` |
| Bytes | `{"kind":"bytes","hex":"0001feff"}` |
| 배열/Vector | `{"kind":"array","items":[{"kind":"uint64","value":"5"}]}` |
| 구조체 | `{"kind":"struct","fields":{"enabled":{"kind":"boolean","value":true}}}` |
| 고정 witness | `"localSecret":{"kind":"uint8","value":"42"}` |

정상 기대값은 `{"outcome":"prove"}`입니다. 예상 거절은 `{"outcome":"reject","stage":"execute","code":"NIGHTPORT_BOOLEAN"}`처럼 설정합니다. 현재 거절 판별기는 `NIGHTPORT_`로 시작하는 assertion 코드만 지원합니다. 지원하는 값 표현이라고 해서 컨트랙트의 타입·길이·조건에도 맞는 것은 아닙니다. 실제 타입 검사는 실행 시 수행됩니다.

## 3. 번들 생성과 QR 서버

report-server 폴더에서 실행합니다. 입력 경로는 현재 작업 디렉터리 기준입니다. 출력 폴더가 이미 있으면 덮어쓰지 않고 거절합니다.

```bash
node prepare-bundle.mjs ../mobile-contracts/managed/typed-counter examples/typed-counter.tests.json ../my-first-suite
node serve-verified.mjs ../my-first-suite/manifest.json 8787
```

PC 기준 실행이 성공하면 QR이 나옵니다. 이 단계에서 오류가 나면 입력/산출물/지원 범위를 먼저 확인합니다. pack 성공 자체는 실행 성공이나 키의 올바름을 증명하지 않습니다.

Windows PowerShell에서 USB 연결을 설정합니다.

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb devices -l
& $adb reverse tcp:8787 tcp:8787
```

폰의 NightPort에서 새 QR을 스캔하고 실행합니다. 이 주소는 USB reverse 방식입니다. 일반 Wi-Fi 접속용 주소가 아닙니다. PC 서버가 살아 있어야 하며 만료된 QR은 다시 생성합니다.

## 4. 결과

```bash
node summarize-suites.mjs
```

정상 케이스는 PASS + independentlyVerified=true + executionComparison=MATCH가 목표입니다. 예상 거절은 PASS + independentlyVerified=false + MATCH가 목표입니다. 후자는 PC와 폰이 같은 assertion 거절을 관찰했다는 뜻입니다.

검증은 단일 호출 증명의 암호학적 검증입니다. 온체인 제출, 전체 원장 상태 전이, 수수료·서명 검증은 포함하지 않습니다. PC·폰 비교는 보고된 proofData 비교이며 제출된 증명과의 별도 암호학적 결합 검증은 아닙니다.

## 지원 범위와 제한

- 컴파일 산출물에 증명 대상 impure 회로 1개, 번들당 1~16개 케이스.
- 인자: 위 다섯 표현. 최대 16개, 중첩 8단계, 총 256노드, 배열 64항목, 구조체 32필드, Bytes 4096바이트.
- witness: 인자 없는 함수, 고정 Uint<8> 반환만 지원. 임의 JS witness, API/DB 조회, private state 갱신은 지원하지 않습니다.
- 생성자 인자 없음, 초기 private state `{}`. 실제 배포 상태/지갑/토큰 이동/컨트랙트 간 호출 테스트는 지원 범위 밖입니다.
- 케이스마다 새 실행 컨텍스트를 생성합니다. normal-after는 앞선 실패 뒤 새 컨텍스트에서도 정상 실행되는지 확인하며, 같은 상태의 롤백을 검증하지 않습니다.
- 비교용 witness 출력이 PC 보고서에 포함될 수 있습니다. 합성 테스트 데이터만 사용하세요.
- 외부 번들은 코드입니다. Node VM과 실행 앱을 신뢰할 수 없는 코드의 보안 격리 수단으로 간주하지 마세요.

자신의 첫 컨트랙트는 인자 없는 단일 회로로 시작하고, 정상 케이스 하나가 통과한 뒤 입력과 예상 거절을 추가하는 편이 디버깅하기 쉽습니다.
