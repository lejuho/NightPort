# brief — NightPort

> 디자인·구현 기록입니다. 배포 여부는 [RELEASE-STATUS.md](../RELEASE-STATUS.md)를 따릅니다.
> 홈·기록·내 컨트랙트·통합 설치는 rc.5에 포함됩니다. 경로 자동 찾기·폴더 탐색은 rc.5에 포함됩니다.


- 매체: TUI(`nightport ui`), Android 앱(`MainActivity`)
- 대상: Midnight Compact 컨트랙트 개발자. 터미널과 폰을 나란히 두고 쓴다.
- 성격: 개발 도구. 조용하고 정확하게. 장식보다 "지금 어느 단계인지"가 먼저 보여야 한다.
- 상업적 사용: 아님
- 유지할 것: 기능, 검증 로직, 4단계 흐름(설정 → QR 스캔 → 폰에서 증명 → PC에서 검증), 기존 문구의 사실 관계
- 규격: 터미널 80열 기준(좁으면 잘라냄, `--plain`·`NO_COLOR` 유지), Android API 30 이상 세로 화면
- 앱 구현 방식(`BUILD_APP`): 기존 View 코드 유지. Compose로 옮기지 않는다.
- 말투 기준(`COPY_TONE`): `README.ko.md`, `report-server/terminal-i18n.mjs`

## 승인된 항목 (2026-12-09)

순서대로 하나씩: T1 → T2 → T3 → A2 → A3 → A4, 이어서 A5 → A6, A7 → A1, 한국어/영문 토글(추가 요청), TUI 전체 화면 레이아웃(추가 요청, T5 색 포함), TUI 홈 메뉴 + 환경 점검, TUI 기록 보기, TUI 내 컨트랙트 준비(셋 다 2026-12-11 추가 요청). 나머지(T4~T10, A8)는 미승인. → TUI 경로 고르기(자동 찾기·폴더 탐색·직접 입력, 2026-12-12 승인)

## 건너뛴 슬롯

- `FONT_KR`/`FONT_LATIN`: TUI는 터미널 폰트, 앱은 시스템 폰트를 쓴다. 승인 항목에 폰트 교체가 없어 `fonts.md`는 만들지 않았다.
- `LOGO_BRAND`, `REF_MOTION`, `MOTION_SKILL`, `UI_KIT`, `COMPONENT_SEARCH`, `GEN_IMAGE`: 이번 범위에 해당 없음.
