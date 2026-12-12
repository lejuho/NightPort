# Stateful rollback tests / 상태 복원 테스트

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


`sequential-v2` keeps the existing committed state until PC validation accepts a
step. Each call snapshots native public state with `stateClone` and deep-copies
private state. A rejected call captures attempted scalar observations, reads the
saved native checkpoint, and retains that checkpoint only after the expected
error and PC comparison both pass. Unexpected errors stop the suite.

새 `rollback` 픽스처는 정상 3단계 뒤에 공개 steps, 비공개 attempts, MerkleTree를
변경한 상태에서 두 번 거절됩니다. 두 경우 모두 steps/attempts는 3에서 4로
바뀌었다가 3으로 복원되어야 합니다. 마지막 호출은 attempts=4와 기존 R2 루트의
멤버십을 검사하므로, 실패 도중 추가한 leaf가 남아 있으면 통과하지 못합니다.

```powershell
.\scripts\dev.ps1 -Distro Ubuntu-24.04 -Fixture rollback
```

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/report-server
node --test rollback.test.mjs
node summarize-suites.mjs
node check-rollback.mjs
```

Completion: 6/6 PASS, 4 independently verified call proofs, 2 expected device
rejections, 6 PC execution comparisons MATCH. Rejections and state observations
are device-reported, not independently verified proofs. The selected scalar
observations are not full tree snapshots. A final circuit assertion checks that
the expected Merkle root remains valid.

This is local test-runner rollback, not blockchain consensus/transaction rollback.
The scope is the existing single-contract public state and serializable private
state. It does not cover wallet effects, external witness side effects, fees,
signatures, remote services, or on-chain submission. Reports contain private
test observations; use fixture data only. Runtime/compiler/SDK versions remain
0.16.0 / 0.31.0 / alpha05. Existing sequential-v1 behavior is unchanged.
