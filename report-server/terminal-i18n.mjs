let current='en';
export function language(value){if(!['en','ko'].includes(value))throw Error('Language must be en or ko / 언어는 en 또는 ko를 지정하세요.');current=value;return current;}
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

nightport inspect --managed <컴파일_산출물_폴더>
nightport init --managed <산출물_폴더> --tests <새_tests.json> [--name demo] [--circuit 회로명]
nightport pack --managed <산출물_폴더> --tests <tests.json> --out <새_번들_폴더>
nightport run --manifest <번들/manifest.json> [--usb | --origin https://host]
nightport run --managed <산출물_폴더> --tests <tests.json> --out <새_번들_폴더> [--usb | --origin https://host]

--lang ko / --lang en              한국어 / English
NIGHTPORT_LANG=ko                  환경변수로 기본 언어 지정

경로는 현재 작업 폴더 기준입니다. run은 Linux/WSL에서 실행합니다.
기본 연결은 ngrok입니다. 안내에 따라 USB를 설정하려면 nightport ui를 사용하세요.
init/pack은 기존 출력을 덮어쓰지 않습니다. TODO 입력값은 직접 편집해야 합니다.
버전: Compact 0.31.0 / runtime 0.16.0 / Kuira 0.1.0-alpha05.
로컬 체크아웃용 CLI이며 npm에 배포된 패키지가 아닙니다.
`,
 ui:`NightPort 선택형 실행기

nightport ui                       시작 시 English / 한국어 선택
nightport ui --lang ko             한국어로 바로 시작
nightport ui --lang en             영어로 바로 시작
nightport ui --plain --lang ko     방향키 대신 번호로 선택

내장 샘플 또는 기존 manifest.json → USB/ngrok/HTTPS → APK 작업 → 실행 확인
USB: 인증된 Android 기기와 ADB가 필요하며 ngrok 계정은 필요 없습니다.
무선: 선택한 WSL 배포판에 ngrok 인증이 설정돼 있어야 합니다.
컨트랙트·테스트만 바뀌면 APK를 재설치하지 않아도 됩니다.
원하는 프로젝트는 inspect → init → 입력값 편집 → pack으로 번들을 준비하세요.
검증은 로컬에서 수행하며 온체인으로 제출하지 않습니다.
메뉴·도움말만 언어가 바뀝니다. 하위 도구의 원본 로그는 그대로 표시합니다.`,
 inspect:'nightport inspect --managed <컴파일_산출물_폴더>\n지원하는 컴파일러 메타데이터와 파일을 확인합니다. 회로를 실행하지는 않습니다.',
 init:'nightport init --managed <산출물_폴더> --tests <새_tests.json> [--name demo] [--circuit 회로명] [--witness-module <새_witnesses.mjs>]\n테스트 설정과 선택적으로 witness 구현 골격을 생성합니다. TODO와 미구현 함수를 채운 뒤 doctor로 확인하세요. 기존 파일은 덮어쓰지 않습니다.',
 pack:'nightport pack --managed <산출물_폴더> --tests <tests.json> --out <새_번들_폴더>\n컴파일 산출물과 테스트 설정을 묶습니다. 증명 생성·검증은 수행하지 않습니다.',
 run:'nightport run --manifest <번들/manifest.json> [--usb | --origin https://host]\nnightport run --managed <산출물_폴더> --tests <tests.json> --out <새_번들_폴더> [--usb | --origin https://host]\nLinux/WSL에서 실행합니다. 기본 연결은 ngrok입니다.\n직접 --usb를 사용하면 adb reverse tcp:8787 tcp:8787 설정이 별도로 필요합니다.\n자동 USB 설정과 선택형 안내는 nightport ui를 사용하세요.'
};
export function helpText(topic,fallback){return current==='ko'?(KO_HELP[topic]??fallback):fallback;}
// Hangul/CJK occupy two terminal columns. Keep menu redraws on one physical line.
const charColumns=c=>{const n=c.codePointAt(0);return /\p{Mark}/u.test(c)?0:(n>=0x1100&&(n<=0x115f||n>=0x2e80&&n<=0xa4cf||n>=0xac00&&n<=0xd7a3||n>=0xf900&&n<=0xfaff||n>=0xff01&&n<=0xff60||n>=0x1f300)?2:1);};
export function textColumns(text){let used=0;for(const c of text)used+=charColumns(c);return used;}
export function clipColumns(text,limit){let out='',used=0;for(const c of text){const width=charColumns(c);if(used+width>limit)break;out+=c;used+=width;}return out;}
