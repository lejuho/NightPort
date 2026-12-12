# External BBoard authorization scenario

> Current baseline: CLI rc.5 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.5 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


Use the pinned unmodified source in external/bboard (UPSTREAM.json + LICENSE) in a separate project directory. Compile with Compact 0.31.0. All preparation uses inspect/init/doctor/pack/run; no BBoard-specific compiler script is needed.

The provided mobile.tests.json and witnesses.mjs belong to the external test project. authorKey and otherKey return different PUBLIC test secrets. Switching witness selectors changes the simulated author; it is not wallet authentication. A counter in private state shows rejected witness updates rolling back.

Expected: post succeeds; another key's takeDown fails; original author's takeDown succeeds and returns the original message. Sequence 1 → 1 → 1 → 2; witnessCalls 0 → 1 → 1 → 2 (rejected attempt reaches 2 before restoration).

## Exact assertion mapping

Existing rejection reporting accepts NIGHTPORT codes. The generic assertionErrors config maps a specified circuit and exact CompactError assertion message to a report code. The packer appends an error-label adapter to the bundled JS. Source Compact and cryptographic keys remain unchanged. Successful return values and proof data are untouched. The mapping is visible in the manifest and included in the bundled JS hash. Other exception classes, messages or circuits are not mapped. This is test-observed rejection, not independent cryptographic verification.

## 한국어

별도 프로젝트에 원본 소스와 라이선스를 복사하고 기존 CLI로 컴파일 산출물을 연결합니다. 설정과 witness 어댑터만 BBoard에 맞게 작성합니다. APK 재빌드는 필요 없습니다.
다른 작성자의 삭제는 원본 컨트랙트의 권한 assertion이 거절합니다. assertionErrors는 그 정확한 오류 문장만 보고용 코드로 바꿉니다. 컨트랙트에 권한 검사를 추가하거나 정상 실행을 실패로 바꾸지 않습니다.
최종 작성자 삭제가 최초 게시물을 반환하는지, 거절 단계의 공개·비공개 관찰 상태가 복원되는지도 검사합니다. 이는 로컬 시나리오이며 온체인 제출/원장 전체 검증은 아닙니다.

Optional source regression check: run report-server/check-bboard-external.mjs with an explicit summary.json path, or from report-server to select the latest external-bboard-auth report. Required: 3 cases PASS, 2 independently verified proofs, 3 execution MATCH, 9 value assertions and the expected rejection rollback.
