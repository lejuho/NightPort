# Execution history and performance / 실행 이력과 성능

The released rc.2 APK already includes this metadata. New reports record an app-installation UUID (not a hardware identifier), manufacturer/model, Android/API/build/ABI, package version, hashes of base and split APKs, runner and app-pinned runtime/Kuira versions. Runtime versions are declarations, not a dynamic SDK probe. Clearing app data changes the installation UUID. Measurements are device-reported, not cryptographically authenticated.

rc.2 APK로 새 실행을 하면 기기·앱·런타임 정보가 기록됩니다. 이전 보고서도 history에 표시하지만 정보가 없으면 성능 비교는 차단합니다. UUID는 앱 설치 단위 식별자이며 기기 하드웨어 ID가 아닙니다.

```bash
nightport history
nightport history --json > history.json
nightport compare --baseline SESSION_A --candidate SESSION_B
nightport compare --baseline A1,A2,A3 --candidate B1,B2,B3 --json > comparison.json
```

Use full session UUIDs from history; these are not bundle hashes. --reports overrides the report directory: npm defaults to ~/.local/state/nightport/reports/verified; the source launcher uses report-server/reports/verified. Complete PASS suites only. Rejections are listed but excluded from timing samples. Missing timings are never zero-filled. Repeated upload retries are one session, never additional samples.

Session QR tokens change the transport bundle hash. We remove only the suite transport descriptors and hash a canonicalized full bundle index (all cases, inputs, environment, artifacts, keys and tests remain). Identical fingerprints mean SAME_BUNDLE_REPEAT. Different fingerprints mean CHANGED_BUNDLE_COMPARISON. Each baseline/candidate group must contain one fingerprint and identical measured environment. Groups must be disjoint. Case IDs/circuits must match; changed inputs can change workload and are explicitly warned about.

세션별 QR 주소는 반복마다 달라집니다. 반복 판정은 세션 연결 정보만 제외한 번들 내용 fingerprint를 사용합니다. 설정·입력·키·코드가 바뀌면 변경 전후 비교로 분류합니다. 같은 이름의 케이스라도 같은 작업량임을 보장하지 않습니다.

Repeat by stopping the server, starting nightport run with the SAME existing manifest, and scanning the fresh QR. Do not repack between repeated measurements. No automated phone execution or session-reuse bypass is added. For changed code, compile/pack a separate bundle and run it on the same APK/device. Select baseline and candidate session lists explicitly. At least 3 runs per group is recommended; small samples are descriptive only.

보고서에는 표본 수, 중앙값, 최솟값, 최댓값, nearest-rank p95와 중앙값 차이를 기록합니다. 자동 성능 회귀 판정은 하지 않습니다. 초기 실행을 임의로 버리지 않습니다. executeMs는 회로 실행과 미증명 트랜잭션 구성, proveMs는 로컬 prover 호출입니다. 다운로드·키 준비·업로드·PC 검증은 포함하지 않습니다.

Thermal status, power-saving state, charging source and battery temperature are sampled before each case. They are included in JSON, not normalized away. Keep these conditions similar and avoid claiming statistical significance. APK/device/runtime differences block comparison. On-chain behavior and proof validity are separate from performance observations.
