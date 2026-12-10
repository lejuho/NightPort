# Device preflight / APK 사전 검사

The updated APK calls the session's POST /preflight before creating the suite run or executing a circuit. It sends the downloaded index hash, pinned versions, supported feature profile and APK/device measurement metadata. The server derives requirements from bundle configuration and returns READY_FOR_EXECUTION or BLOCKED with exact reasons. Both sides save device-preflight.json; this is not a proof-verification PASS.

The native bridge profile is conservatively required for every bundle. It declares the tested alpha05 bridge set; it does not infer every Compact operation from source or dynamically test SDK functionality. The app checks bridge asset presence. Feature claims and version strings remain app-declared, not remote attestation. PC reference execution may already have happened when the QR is shown.

This is a cooperative compatibility check in the updated APK. Legacy APKs do not call it and existing server start/report behavior remains backward compatible. Therefore absence of device-preflight.json means NOT CHECKED, not compatible. This version does not remotely stop an old APK from executing offline or enforce an APK upgrade on all clients. The updated APK stops when the server lacks the endpoint or returns BLOCKED.

새 APK는 회로 실행 전에 번들 해시·버전·기능 목록을 확인합니다. 필요한 기능이 없거나 버전이 다르면 원인을 표시하고 중단합니다. PC에는 세션 폴더/device-preflight.json이 남습니다. 앱 업데이트 후 새 QR로 실행하세요.
이전 APK는 이 검사를 호출하지 않으므로 기록이 없으면 미확인입니다. 호환성 확인은 기능 선언 비교이며 증명 검증이나 모든 컨트랙트의 실행 보증이 아닙니다. 런타임 버전이 자동 탐지됐다고 해석하지 마세요.
