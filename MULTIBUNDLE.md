# 같은 APK로 번들 교체

현재 CLI rc.5 + APK·검증기 rc.2는 manifest의 컨트랙트·회로를 읽어 실행합니다.
지원되는 다른 번들을 시험할 때 APK를 다시 빌드하지 않습니다.
[설치](FIRST-PASS.ko.md) · [지원 범위](PROJECT-CLI.md) · [배포 상태](RELEASE-STATUS.md)

```bash
nightport run --manifest ./bundle-a/manifest.json --usb
# 폰 결과 확인 후 Ctrl+C, 다음 세션의 새 QR 스캔
nightport run --manifest ./bundle-b/manifest.json --usb
# 폰 결과 확인 후 Ctrl+C
nightport run --manifest ./bundle-a/manifest.json --usb
```

매 세션의 JS·키·산출물은 해시로 검사하고 세션별 저장소를 사용합니다.
PC는 선택된 회로의 entry point와 검증 키로 증명을 검사합니다. A → B → A 반복은
다른 번들의 코드·키가 남아 영향을 주는 문제를 살펴보는 회귀 절차입니다.

번들당 컨트랙트 하나, 증명 회로·케이스 각각 1~16개를 지원합니다. 입력·witness·
초기화·sequential 상태도 지정할 수 있습니다. 모든 Compact 앱이 호환된다는 뜻은
아니며, 버전과 지원 타입을 맞추고 실제 폰에서 새 세션을 확인해야 합니다.

결과는 같은 터미널에 표시됩니다. 과거 결과는 `nightport report --session UUID`로
읽습니다. 기존 `summarize-bundles.mjs`와 `check-native-regression.mjs`는 옛 counter/
paired-counter 산출물·보고서가 필요한 소스 개발용 검사입니다. npm 설치에 포함되지 않습니다.
호출 증명 검증과 기기 관찰 비교는 별개이며 온체인 제출은 없습니다.
