# Environment checks / 환경 검사

In the WSL distribution used to run NightPort:

```sh
nightport doctor --environment --transport usb --lang ko
nightport doctor --environment --transport ngrok --compile
nightport doctor --managed /actual/compiled/path --tests /actual/tests.json
```

The first two inspect the current shell, not another WSL distribution. Node 22+, Linux, and the default verifier executable are required. Compact is required only with --compile. A Compact version command passing does not confirm that the pinned compiler is installed. ngrok is checked only for ngrok transport; it does not read or print authentication secrets. Authentication is checked at actual tunnel startup. USB ADB lookup is advisory because Windows may use a full SDK path. Device authorization and reverse forwarding remain the launcher's responsibility. Existing HTTPS tunnel reachability is not checked.

The TUI starts the existing dev-session script, which now runs these checks before opening a tunnel or QR server. PowerShell's existing optional APK rebuild happens before that script; this change does not pre-check Java/Gradle/Android SDK or move that rebuild. Run the environment command separately before requesting a rebuild. `nightport run` uses this shared launcher and performs the checks. Direct `serve-verified.mjs` bypasses launcher environment/USB/tunnel setup; use doctor and configure transport explicitly there.

Environment checks are separate from the existing project doctor. Project doctor checks artifacts, versions, arguments, initialization, witness module syntax and packing without executing contracts. Neither check establishes APK compatibility, runtime witness behavior, native binary compatibility, proof validity or on-chain correctness. The phone's preflight and execution/verification remain necessary.

실제 사용하는 WSL 배포판에서 실행하세요. --compile 없이 기존 번들을 실행하면 Compact는 필수가 아닙니다. 검사 통과는 준비물 확인이며 실행 성공 보장이 아닙니다. Node가 아예 없으면 CLI 자체를 실행할 수 없으므로 먼저 Node를 설치해야 합니다.

rc.4 BBoard USB 검증 결과는 [배포 상태](RELEASE-STATUS.md)를 참고하세요. 새 환경에서는 해당 환경의 새 세션으로 확인합니다. 별도 프로젝트의 실제 산출물·설정 경로로 프로젝트 doctor → pack → run → 폰 QR 스캔 → history/diagnose 순서를 확인하세요. 기존 보고서 PASS를 새 환경 재현 성공으로 간주하지 마세요.
