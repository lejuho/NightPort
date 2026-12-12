let current='en';
export function language(value){if(!['en','ko'].includes(value))throw Error('Language must be en or ko / 언어는 en 또는 ko를 지정하세요.');current=value;return current;}
export const currentLanguage=()=>current;
export function languageArgs(args,env=process.env){
 const rest=[];let selected=env.NIGHTPORT_LANG||null,seen=false;
 for(let i=0;i<args.length;i++){
  if(args[i]==='--lang'){if(seen||!args[i+1])throw Error('Use --lang en or --lang ko');selected=args[++i];seen=true;}
  else rest.push(args[i]);
 }
 if(selected!==null&&!['en','ko'].includes(selected))throw Error('Language must be en or ko / 언어는 en 또는 ko를 지정하세요.');
 return {args:rest,language:selected};
}
export const KO={
 'Install and run example':'설치하고 예제 실행',
 'Prepare verifier and BBoard, then show the USB QR':'검증기·BBoard 준비 후 USB QR 표시',
 'Android app':'Android 앱',
 'The signed release APK is already on the phone':'폰에 릴리스 APK가 이미 설치되어 있음',
 'Install release APK':'릴리스 APK 설치',
 'USB update only; never uninstall the existing app':'USB로 설치·업데이트하며 기존 앱을 삭제하지 않음',
 'Results appear here automatically. After checking the phone, press Ctrl+C.':'이 터미널에 결과가 자동 표시됩니다. 폰에서도 확인한 뒤 Ctrl+C로 종료하세요.',
 'One-time consumption':'널리파이어 1회 소비',
 'Nullifiers, replay rejection and recovery':'재소비·위조 거절과 실패 후 정상 소비',
 'Choose a number (q to cancel): ':'번호 선택 (q: 취소): ',
 'Select one of the numbers above.':'위 목록에 있는 번호를 입력하세요.',
 ' ↑/↓ select · Enter continue · Esc cancel':' ↑/↓ 선택 · Enter 다음 · Esc 취소',
 ' ↑/↓ select · Enter continue · Esc back · q cancel':' ↑/↓ 선택 · Enter 다음 · Esc 이전 · q 취소',
 'Choose a number (b to go back, q to cancel): ':'번호 선택 (b: 이전, q: 취소): ',
 '(leave empty to go back)':'(비우고 Enter: 이전)',
 '! adb was not found. Install Android platform-tools or choose another connection.':'! adb를 찾지 못했습니다. Android platform-tools를 설치하거나 다른 연결을 선택하세요.',
 '! More than one Android device is connected. Leave one connected.':'! Android 기기가 여러 대 연결돼 있습니다. 한 대만 남겨 두세요.',
 '! No authorized Android device found. Connect the phone and allow USB debugging.':'! 인증된 Android 기기가 없습니다. 폰을 연결하고 USB 디버깅을 허용하세요.',
 'Check again':'다시 확인', 'Change connection':'연결 방식 변경',
 'Progress':'진행', 'Selected':'선택한 값',
 'What would you like to do?':'무엇을 할까요?',
 'Run a test':'테스트 실행', 'Pick a test and a connection':'테스트와 연결 방식 선택',
 'Check environment':'환경 점검', 'Node, verifier, Compact, ADB and ngrok':'Node·검증기·Compact·ADB·ngrok',
 'Environment check':'환경 점검', 'Checking the environment…':'환경을 점검하는 중…',
 'Back':'이전',
 'Looking in this folder…':'이 폴더에서 찾는 중…',
 'Compiled contracts found under this folder':'이 폴더 아래에서 찾은 컴파일 결과', 'No compiled contract was found under this folder.':'이 폴더 아래에서 컴파일 결과를 찾지 못했습니다.',
 'Test files found under this folder':'이 폴더 아래에서 찾은 테스트 파일', 'No NightPort test file was found under this folder.':'이 폴더 아래에서 NightPort 테스트 파일을 찾지 못했습니다.',
 'Bundles found under this folder':'이 폴더 아래에서 찾은 번들', 'No bundle manifest was found under this folder.':'이 폴더 아래에서 번들 manifest를 찾지 못했습니다.',
 'Browse folders':'폴더 탐색', 'Create {name}':'{name} 만들기',
 'Type a path':'경로 직접 입력',
 'More':'더 보기', 'Previous':'앞 목록',
 'Use this folder':'이 폴더 사용', '../':'../', 'Parent folder':'상위 폴더',
 'compiled contract':'컴파일 결과', 'NightPort tests':'NightPort 테스트', 'bundle manifest':'번들 manifest',
 'A compiled contract folder contains compiler/contract-info.json.':'컴파일 결과 폴더에는 compiler/contract-info.json이 있습니다.',
 'Choose a .json file with schema 1 test cases.':'schema 1 테스트 케이스가 든 .json 파일을 고르세요.',
 'Choose the manifest.json inside a packed bundle.':'번들 폴더 안의 manifest.json을 고르세요.',
 'Choose another folder':'다른 폴더 선택', 'Choose another file':'다른 파일 선택',
 'File not found':'파일을 찾을 수 없습니다', 'This file is not valid JSON':'올바른 JSON 파일이 아닙니다',
 'My compiled contract':'내 컨트랙트', 'Check it, write tests and pack it here':'점검, 테스트 작성, 번들 만들기까지',
 'Compiled contract folder':'컴파일 결과 폴더(managed) 경로', 'Reading the compiled contract…':'컴파일 결과를 읽는 중…',
 'Enter another folder':'다른 폴더 입력', 'none':'없음', 'Proof circuits':'증명 회로', 'Witnesses':'witness',
 'Create a test draft':'테스트 초안 만들기', 'A new tests.json with TODO inputs to fill in':'TODO 입력값을 채워 넣을 새 tests.json',
 'Use existing tests':'기존 테스트 사용', 'A tests.json you already wrote':'이미 작성한 tests.json',
 'New tests.json path':'새 tests.json 경로', 'tests.json path':'tests.json 경로',
 'This contract has witnesses. How should the tests supply them?':'이 컨트랙트에는 witness가 있습니다. 테스트에서 어떻게 제공할까요?',
 'Values in tests.json':'tests.json에 값으로', 'Fixed witness results per case':'케이스마다 고정된 witness 결과',
 'Witness module draft':'witness 모듈 초안', 'A witnesses.mjs next to tests.json to implement':'tests.json 옆에 직접 구현할 witnesses.mjs 생성',
 '✓ Draft saved':'✓ 초안을 저장했습니다', '✓ Witness module draft':'✓ witness 모듈 초안',
 'Open it in your editor, replace every TODO, then choose Check again.':'편집기에서 열어 TODO를 모두 바꾼 뒤 다시 확인을 선택하세요.',
 'Checking the contract and tests…':'컨트랙트와 테스트를 점검하는 중…',
 '! These need fixing before packing.':'! 번들을 만들기 전에 아래 항목을 고쳐야 합니다.',
 '✓ Checks passed: {n}':'✓ 통과한 점검: {n}개',
 'Static check only. The contract has not been executed and no proof was generated.':'정적 점검만 했습니다. 컨트랙트를 실행하거나 증명을 만들지는 않았습니다.',
 'Continue':'계속', 'Choose the phone connection next':'다음은 휴대폰 연결 선택', 'After saving your edits':'파일을 고쳐 저장한 뒤',
 'New bundle':'새 번들', 'Packing the bundle…':'번들을 만드는 중…',
 'View history':'기록 보기', 'Past runs, diagnostics and comparison':'지난 실행·진단·비교',
 'History':'실행 기록', 'Reading reports…':'보고서를 읽는 중…',
 'No runs recorded yet. Results appear here after a session finishes.':'아직 기록된 실행이 없습니다. 세션이 끝나면 결과가 여기에 표시됩니다.',
 '{n} runs, newest first':'실행 {n}건, 최신순', '{n} cases':'케이스 {n}개', '… and {n} more':'… 외 {n}개',
 'Unreadable reports not shown: {n}. Details: nightport history --json':'읽지 못한 보고서 {n}건은 숨겼습니다. 자세히: nightport history --json',
 'Older runs':'이전 기록 더 보기', 'Newer runs':'최근 기록으로',
 'Run details':'실행 상세', 'Session':'세션', 'Contract':'컨트랙트', 'Result':'결과', 'execute':'실행', 'prove':'증명',
 'Export diagnostics':'진단 파일 저장', 'Save a JSON file in the current folder':'현재 폴더에 JSON 파일로 저장합니다',
 'Compare with another run':'다른 실행과 비교', 'Timings of two passing runs':'통과한 두 실행의 소요 시간',
 '✓ Saved':'✓ 저장했습니다', '! This file already exists:':'! 같은 이름의 파일이 이미 있습니다:',
 'Inputs, private state, tokens and raw error text are left out. Review the file before sharing it.':'입력값, 비공개 상태, 토큰, 오류 원문은 넣지 않았습니다. 공유하기 전에 내용을 확인하세요.',
 '! Only passing runs can be compared.':'! 통과한 실행만 비교할 수 있습니다.',
 '! There is no other passing run of this contract to compare with.':'! 이 컨트랙트에는 비교할 다른 통과 실행이 없습니다.',
 'Compare with':'비교 대상 선택', 'Choose the run to compare with.':'비교할 실행을 고르세요.', 'Comparison':'비교 결과',
 'Same bundle, run twice':'같은 번들을 두 번 실행', 'The bundle changed between these runs':'두 실행 사이에 번들이 바뀌었습니다',
 'Timings are reported by the phone. With one run on each side this is a description, not a regression verdict.':'소요 시간은 폰이 보고한 값입니다. 양쪽 모두 1회 실행이라 참고용이며, 성능 저하 판정이 아닙니다.',
 'Full detail: nightport compare --json':'자세히: nightport compare --json',
 'NOT_COMPARABLE: device, APK or runtime differs':'비교할 수 없습니다: 기기, APK 또는 런타임이 다릅니다',
 'NOT_COMPARABLE: case IDs/circuits differ':'비교할 수 없습니다: 케이스나 회로 구성이 다릅니다',
 'Missing measurement metadata: rebuild/install APK and collect new sessions':'측정 정보가 없습니다. APK를 다시 빌드·설치한 뒤 새로 실행하세요',
 'No independently verified successful samples':'독립 검증된 성공 케이스가 없습니다',
 'Case coverage differs':'케이스 구성이 다릅니다',
 'ADB is only needed for USB, ngrok only for wireless.':'ADB는 USB 연결에만, ngrok은 무선 연결에만 필요합니다.',
 'Device authorization, ngrok login and proofs are checked when a session starts.':'기기 인증, ngrok 로그인, 증명은 세션을 시작할 때 확인합니다.',
 '✓ Environment check passed':'✓ 환경 점검 통과',
 '! The session cannot start until these are fixed.':'! 아래 항목을 해결해야 세션을 시작할 수 있습니다.',
 '! The environment check could not run in the selected WSL distribution.':'! 선택한 WSL 배포판에서 환경 점검을 실행하지 못했습니다.',
 ' Type or paste · Enter continue · Esc back':' 입력 또는 붙여넣기 · Enter 다음 · Esc 이전',
 'Mobile circuit test runner':'모바일 회로 테스트 도구',
 'Configure > Scan QR > Prove on phone > Verify on PC':'설정 > QR 스캔 > 폰에서 증명 > PC에서 검증',
 'WSL environment':'WSL 배포판 선택',
 'Recommended for this checkout':'현재 프로젝트의 권장 배포판',
 '1 / 4  Test source':'1 / 4  테스트 대상',
 'Built-in sample':'내장 샘플',
 'Start with a known test suite':'준비된 테스트로 시작합니다',
 'Existing bundle':'기존 번들',
 'Use your bundle/manifest.json':'내 번들의 manifest.json을 지정합니다',
 'Manifest path':'manifest.json 경로',
 'A manifest path is required':'manifest.json 경로를 입력하세요.',
 'Expected a NightPort schema 2 bundle manifest':'NightPort schema 2 번들의 manifest.json이 필요합니다.',
 'Choose a sample':'샘플 선택',
 'Hello World':'Hello World',
 'Strings, Unicode and independent proof verification':'문자열·유니코드·증명 독립 검증',
 'Multiple circuits':'다중 회로',
 'Run increment and add from one bundle':'하나의 번들에서 increment와 add 실행',
 'Public state':'공개 상태',
 'Carry state between calls':'호출 사이의 원장 상태 유지',
 'Private state':'비공개 상태',
 'Carry witness state between calls':'호출 사이의 witness 상태 유지',
 'Map lifecycle':'Map 전체 동작',
 'Insert, read, update and delete':'삽입·조회·수정·삭제',
 'Merkle tree':'머클 트리',
 'Insert leaves and check roots':'leaf 삽입과 루트 확인',
 'Membership':'머클 멤버십',
 'Valid proofs and invalid leaf/path/root rejection':'정상 증명과 잘못된 leaf·경로·루트 거절',
 'Rollback and retry':'상태 복원과 재시도',
 'Restore public/private state after rejection':'거절 후 공개·비공개 상태 복원',
 'Map basics':'Map 기초',
 'Insert and read two entries':'두 항목 삽입과 조회',
 '2 / 4  Phone connection':'2 / 4  휴대폰 연결',
 'USB cable':'USB 유선',
 'No account required · enable USB debugging':'계정 불필요 · USB 디버깅 필요',
 'Wireless / ngrok':'무선 / ngrok',
 'Existing ngrok account and authentication required':'ngrok 계정과 기존 인증 설정 필요',
 'Existing HTTPS tunnel':'기존 HTTPS 터널',
 'Bring your own tunnel to port 8787':'8787 포트에 연결된 터널 주소 사용',
 'HTTPS origin':'HTTPS 기본 주소',
 '3 / 4  Android app':'3 / 4  Android 앱',
 'Use installed APK':'설치된 APK 사용',
 'Choose this when only tests/contracts changed':'테스트·컨트랙트만 바뀌었다면 선택',
 'Rebuild and install APK':'APK 재빌드 및 설치',
 'USB debugging connection required':'USB 디버깅 연결 필요',
 '3 / 4  Android app: use the installed NightPort APK.':'3 / 4  Android 앱: 설치된 NightPort APK를 사용합니다.',
 '4 / 4  Review':'4 / 4  실행 전 확인',
 'Test':'테스트', 'Connection':'연결', 'Environment':'실행 환경', 'Command':'실행 명령',
 'rebuild + install':'재빌드 및 설치', 'use installed app':'설치된 앱 사용',
 'Start session?':'세션을 시작할까요?',
 'Start':'시작', 'Prepare the session and show its QR':'세션을 준비하고 QR을 표시합니다',
 'Cancel':'취소', 'No build or session will be started':'빌드나 세션을 시작하지 않습니다',
 'Cancelled.':'취소했습니다.',
 'Connect exactly one authorized Android device. Check adb devices.':'인증된 Android 기기 한 대를 연결하세요. adb devices로 확인할 수 있습니다.',
 'ADB reverse failed':'ADB 포트 연결에 실패했습니다.',
 'Scan the session QR in NightPort. Keep this terminal open.':'NightPort 앱에서 세션 QR을 스캔하세요. 이 터미널은 열어 두세요.',
 'Ctrl+C stops the session. Proof results appear on the phone and in reports/verified.':'Ctrl+C로 세션을 종료합니다. 검증 결과는 폰과 reports/verified에 표시됩니다.',
 'The guided launcher needs an interactive terminal. Use nightport help for scriptable commands.':'선택형 화면은 대화형 터미널에서 실행하세요. 명령어 목록은 nightport help로 확인할 수 있습니다.',
 'Use nightport ui [--plain]':'사용법: nightport ui [--plain] [--lang en|ko]',
 'No WSL distribution found. Use a Linux shell with Node, Compact and the native verifier installed.':'WSL 배포판을 찾지 못했습니다. Node·Compact·네이티브 검증기가 설치된 Linux 환경을 사용하세요.',
 'Enter an HTTPS origin only, for example https://example.ngrok-free.dev':'경로 없이 HTTPS 기본 주소를 입력하세요. 예: https://example.ngrok-free.dev',
 'Choose a WSL distribution':'WSL 배포판을 선택하세요.',
 'Unknown connection':'지원하지 않는 연결 방식입니다.',
 'Unknown sample':'지원하지 않는 샘플입니다.',
 'Choose one test source':'테스트 대상은 하나만 지정하세요.',
 'APK rebuild is available through the Windows launcher. Build/install the APK separately on this host.':'APK 재빌드는 Windows 실행기에서 지원합니다. 현재 환경에서는 별도로 빌드·설치하세요.'
};
export function t(text){return current==='ko'?(KO[text]??text):text;}
export const KO_HELP={
 help:`NightPort — 모바일 회로 테스트 도구

nightport                         대화형 터미널에서 선택형 실행기 열기
nightport ui [--plain]             메뉴로 테스트·USB/무선·APK 작업 선택
nightport help <command>           명령별 도움말
nightport setup [--install-apk]     검증기·예제 준비 및 환경 점검
nightport quickstart [--install-apk] 준비 후 예제 QR 실행
nightport report --session <UUID>   저장된 결과 조회 (실행 결과는 자동 표시)
nightport history                  실행 기록
nightport diagnose --session <UUID> --out <새_진단.json>
nightport compare --baseline <UUID> --candidate <UUID>
nightport doctor --environment [--transport usb|ngrok|origin]
nightport doctor --managed <산출물_폴더> --tests <tests.json>
nightport verifier install --manifest <release.json>
nightport verifier status

nightport compile --source <contract.compact> --managed <새_산출물_폴더>
nightport inspect --managed <컴파일_산출물_폴더>
nightport init --managed <산출물_폴더> --tests <새_tests.json> [--name demo] [--circuit 회로명]
nightport pack --managed <산출물_폴더> --tests <tests.json> --out <새_번들_폴더>
nightport run --manifest <번들/manifest.json> [--usb | --origin https://host]
nightport run --managed <산출물_폴더> --tests <tests.json> --out <새_번들_폴더> [--usb | --origin https://host]

--lang ko / --lang en              한국어 / English
NIGHTPORT_LANG=ko                  환경변수로 기본 언어 지정

경로는 현재 작업 폴더 기준입니다. run은 Linux/WSL에서 실행합니다.
run의 기본 연결은 ngrok, quickstart의 기본은 USB입니다. --usb는 ADB reverse를 자동 설정합니다.
init/pack은 기존 출력을 덮어쓰지 않습니다. TODO 입력값은 직접 편집해야 합니다.
버전: Compact 0.31.0 / runtime 0.16.0 / Kuira 0.1.0-alpha05.
npm CLI와 소스 CLI에서 사용할 수 있습니다. 내장 fixture·APK 빌드는 소스 체크아웃 전용입니다.
`,
 ui:`NightPort 선택형 실행기

nightport ui                       시작 시 English / 한국어 선택
nightport ui --lang ko             한국어로 바로 시작
nightport ui --lang en             영어로 바로 시작
nightport ui --plain --lang ko     방향키 대신 번호로 선택

기존 번들 또는 내 컨트랙트 → 파일 찾기/폴더 탐색/직접 입력 → USB/ngrok/HTTPS → 실행 확인
설치하고 예제 실행은 quickstart로 연결합니다. 내장 샘플·APK 빌드는 소스 실행 전용입니다.
USB: 인증된 Android 기기와 ADB가 필요하며 ngrok 계정은 필요 없습니다.
무선: 선택한 WSL 배포판에 ngrok 인증이 설정돼 있어야 합니다.
컨트랙트·테스트만 바뀌면 APK를 재설치하지 않아도 됩니다.
원하는 프로젝트는 compile → inspect → init → 입력값 편집 → doctor → pack으로 준비하거나 내 컨트랙트 메뉴에서 경로를 고르세요.
검증은 로컬에서 수행하며 온체인으로 제출하지 않습니다.
메뉴·도움말만 언어가 바뀝니다. 하위 도구의 원본 로그는 그대로 표시합니다.`,
 inspect:'nightport inspect --managed <컴파일_산출물_폴더>\n지원하는 컴파일러 메타데이터와 파일을 확인합니다. 회로를 실행하지는 않습니다.',
 init:'nightport init --managed <산출물_폴더> --tests <새_tests.json> [--name demo] [--circuit 회로명] [--witness-module <새_witnesses.mjs>]\n테스트 설정과 선택적으로 witness 구현 골격을 생성합니다. TODO와 미구현 함수를 채운 뒤 doctor로 확인하세요. 기존 파일은 덮어쓰지 않습니다.',
 pack:'nightport pack --managed <산출물_폴더> --tests <tests.json> --out <새_번들_폴더>\n컴파일 산출물과 테스트 설정을 묶습니다. 증명 생성·검증은 수행하지 않습니다.',
 run:'nightport run --manifest <번들/manifest.json> [--usb | --origin https://host]\nnightport run --managed <산출물_폴더> --tests <tests.json> --out <새_번들_폴더> [--usb | --origin https://host]\nLinux/WSL에서 실행합니다. 기본 연결은 ngrok입니다.\n--usb는 ADB 검색·기기 선택·reverse 설정을 자동 처리합니다.\n자동 USB 설정과 선택형 안내는 nightport ui를 사용하세요.'
};
export function helpText(topic,fallback){return current==='ko'?(KO_HELP[topic]??fallback):fallback;}
// Hangul/CJK occupy two terminal columns. Keep menu redraws on one physical line.
const charColumns=c=>{const n=c.codePointAt(0);return /\p{Mark}/u.test(c)?0:(n>=0x1100&&(n<=0x115f||n>=0x2e80&&n<=0xa4cf||n>=0xac00&&n<=0xd7a3||n>=0xf900&&n<=0xfaff||n>=0xff01&&n<=0xff60||n>=0x1f300)?2:1);};
export function textColumns(text){let used=0;for(const c of text)used+=charColumns(c);return used;}
export function clipColumns(text,limit){let out='',used=0;for(const c of text){const width=charColumns(c);if(used+width>limit)break;out+=c;used+=width;}return out;}
