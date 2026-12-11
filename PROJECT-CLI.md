> Typed witness import rules and TODO shapes: [CLI-TYPES.md](CLI-TYPES.md).

# 프로젝트 산출물로 NightPort 사용하기

## 설정을 어디까지 열어 두는가

| 항목 | 현재 범위 |
|---|---|
| 프로젝트·파일 위치 | 절대 경로 또는 명령을 실행한 폴더 기준 상대 경로. 공백 포함 가능 |
| 설정 파일 이름 | 자유. tests.json 등 고정 이름을 요구하지 않음 |
| 산출물 최상위 폴더 | 자유. `--managed`로 지정 |
| 산출물 내부 배치 | 컴파일러 기본 구조 고정. 임의로 흩어진 키 파일의 경로 매핑은 아직 미지원 |
| 번들 출력 위치 | `--out`으로 지정한 새 폴더. 기존 파일을 덮어쓰지 않음 |
| 컨트랙트 수 | 번들 하나당 컨트랙트 하나 |
| 회로·케이스 수 | 현재 각각 1~16개. 회로 반복 호출 및 순서 지정 가능 |
| 테스트 입력 | uint64, Field, boolean, bytes, string, array, struct의 명시적 JSON 타입 |
| witness | 인자 없는 typed witness. UInt/Field/Boolean/Bytes/문자열/배열/구조체 지원. Uint<8>은 uint8/counter-uint8 정책도 지원 |
| 상태 | 초기 빈 상태 또는 명시적인 sequential-v1/v2 시나리오. 온체인 상태 가져오기 미지원 |
| 임의 코드 | 설정 파일에 JavaScript 함수·외부 API 호출을 넣는 기능은 없음 |

지원하지 않는 상태·witness를 임의로 추측하지 않습니다. 먼저 inspect로
메타데이터·파일 구조를 확인하고 init 초안을 편집하세요. inspect 성공은
실행/증명 성공이나 생성자 호환성까지 보장하지 않습니다.

## 설치: 공개 npm 패키지

Node.js 22 이상, Linux x64 또는 WSL Ubuntu 24.04에서:

```bash
npm install --global nightport-verified-session@0.6.1-rc.4
nightport --version
```

CLI rc.4는 APK·검증기 rc.2와 함께 사용합니다.
[첫 PASS 가이드](FIRST-PASS.ko.md)에서 APK·검증기 설치를 이어가세요.
홈 메뉴·기록 보기·내 컨트랙트 입력은 rc.3에도 포함돼 있습니다.
자기 컨트랙트를 컴파일할 때만 Compact 0.31.0이 필요합니다.

rc.4는 `quickstart`로 검증기·예제 준비·환경 검사·실행을 묶고,
같은 터미널에 결과를 자동 표시합니다.
[통합 실행 안내](ONE-COMMAND.md)를 참고하세요.

## 소스 개발: 체크아웃에 명령어 연결

WSL에서 NightPort 프로젝트의 report-server로 이동합니다.

```bash
npm ci
npm link
nightport --help
```

위 `npm link`는 공개 배포본 대신 현재 소스에 명령을 연결하는 개발용 방법입니다.
일반 사용자는 저장소를 clone할 필요 없이 위의 공개 npm 패키지를 설치하면 됩니다.
소스로 개발할 때는 상위 `scripts/dev-session.mjs`도 필요하므로 report-server만
따로 복사하지 마세요. 무선 ngrok 인증은 별도로 필요합니다.

전역 명령 연결 권한이 없거나 기존 `nightport` 명령과 충돌하면 npm link 대신:

```bash
node /실제/NightPort/report-server/project-cli.mjs --help
```

이후 예시의 nightport를 이 명령으로 대체할 수 있습니다. sudo는 필요하지 않습니다.

## 사용 예

다른 개발자의 프로젝트 디렉터리에서:

```bash
# 기존 도구로 먼저 컴파일. 출력 폴더 이름은 자유입니다.
compact compile +0.31.0 contracts/counter.compact build/counter

nightport inspect --managed ./build/counter
nightport init --managed ./build/counter --tests ./test/mobile.json --name my-counter
```

필요하면 `--circuit add`로 초안의 회로를 하나만 선택합니다. 생략하면 각 회로당
정상 케이스 초안을 하나씩 만듭니다. 인자나 witness가 필요한 곳에는 `kind: TODO`가
들어갑니다. 이를 실제 값으로 수정하기 전에는 pack이 거부합니다. 인자 없는 회로라도
기대 결과가 맞는지는 개발자가 확인해야 합니다.

예: 실제 컨트랙트에 `add(amount)` 회로가 있고 witness는 없는 경우:

```json
{
  "schema": 1,
  "name": "my-counter",
  "cases": [
    {
      "id": "add-five",
      "circuit": "add",
      "args": [{"kind": "uint64", "value": "5"}],
      "witnesses": {},
      "expect": {"outcome": "prove"}
    }
  ]
}
```

```bash
# 패키징만 수행: 실행·증명은 하지 않음
nightport pack --managed ./build/counter --tests ./test/mobile.json --out ./mobile-bundle-001

# 만든 번들로 무선 QR 세션 실행
nightport run --manifest ./mobile-bundle-001/manifest.json

# 또는 새 출력 폴더에 패키징하고 세션까지 한 번에
nightport run --managed ./build/counter --tests ./test/mobile.json --out ./mobile-bundle-002
```

기본 run은 ngrok을 시작하고 공개 HTTPS 주소를 자동으로 읽습니다. 기존 서버와
ngrok은 먼저 종료합니다. 직접 관리하는 터널은 `--origin https://실제주소`,
USB는 `--usb`를 붙이세요. USB 사용 전 Windows에서 adb reverse가 필요합니다.
run은 WSL/Linux에서 실행합니다. PC 검증기는 현재
`~/.cache/nightport-native-verifier/target/release/nightport-native-verifier` 경로를 사용합니다.

## 산출물 구조와 검사

`--managed`는 다음 파일이 있는 폴더를 가리킵니다.

```text
compiler/contract-info.json
contract/index.js
keys/<회로이름>.prover
keys/<회로이름>.verifier
zkir/<회로이름>.bzkir
```

회로 이름은 contract-info.json에서 읽습니다. 개발자가 각 키 파일 경로를
입력하지 않습니다. 현재 packer 제약상 모든 회로가 impure proof circuit이어야
하며, 사용하지 않는 회로의 키도 함께 포함합니다. pure 회로나 교차 컨트랙트 호출,
지원 버전 밖 산출물, witness 인자가 있는 구조는 거부합니다.

pack은 파일 복사·JS 실행 형식 변환·manifest 검사를 수행합니다. 서버 시작 시
파일 해시와 세션 색인이 생성됩니다. 여러 케이스에서는 세션용 색인에 케이스별
주소 등이 추가되므로, QR의 해시는 단순히 설정 파일의 해시가 아닙니다.
이 검사는 소스 재현 빌드 검증을 뜻하지 않습니다.

## 테스트 작성 범위

- `args`는 회로의 선언 순서입니다. 필드·벡터 크기 등 실제 타입 제약은 실행 시에도 검사됩니다.
- witness 이름은 컴파일러 메타데이터와 일치해야 합니다. 관련 설정은 [PRIVATE-COUNTER.md](PRIVATE-COUNTER.md)를 참고하세요.
- 기대 거절은 `{"outcome":"reject","stage":"execute","code":"NIGHTPORT_..."}` 형식이며 현재 인식하는 오류 코드 규칙에 맞아야 합니다.
- 기본 케이스는 각각 초기 상태에서 실행합니다. 앞 호출의 상태를 사용할 때는 [SCENARIO.md](SCENARIO.md)의 scenario와 ledgerAfter를 작성합니다.
- 생성자 인자, 사용자 지정 초기 비공개 상태, 온체인 자산·지갑 연결, 임의 witness 함수는 이번 CLI 확장에 포함되지 않습니다.
- 지원 범위와 검증 한계는 [README.ko.md](README.ko.md)를 참고하세요. witness 출력은 PC로 전송될 수 있습니다.

보고서는 호출한 외부 프로젝트가 아니라 NightPort 체크아웃의
`report-server/reports/verified`에 저장됩니다. CLI 연결을 해제할 때는
`npm unlink -g nightport-verified-session`을 사용합니다.

## 검증 상태

CLI 테스트는 임시 컴파일 메타데이터와 가짜 키 파일을 사용해 경로 처리·초안 생성·
출력 보호·패키징을 검사합니다. 새 프로젝트의 실제 회로 증명 성공은 폰에서
별도 확인해야 합니다. 이 변경은 Android 앱/증명 알고리즘을 변경하지 않습니다.
