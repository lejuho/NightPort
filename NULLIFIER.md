# One-time note consumption / 널리파이어 1회 소비

> Current baseline: CLI rc.4 + APK/verifier rc.2. [Installation](FIRST-PASS.md) ·
> [Release status](RELEASE-STATUS.md). Build/check scripts below are source-checkout
> regression tools, not npm commands. rc.4 displays results in the running terminal;
> confirm the phone result, then Ctrl+C. Additional checkers are optional and may
> test fixture-specific properties beyond the summary. Rebuild binaries only when
> changing their source; the released components already contain this support.


This synthetic fixture composes the existing Merkle, Map, typed-witness and
sequential-v2 rollback paths. It uses the public project CLI for inspect/init/pack.
No changes to Android, Kuira or the native verifier are needed.

The two fixed test secrets are public fixture data. Commitments and nullifiers
use the pinned runtime's persistentHash over Vector<2, Bytes<32>>:

- Commitment: `[pad(32, "nightport-note-v1"), secret]`
- Nullifier: `[pad(32, "nightport-nullifier-v1"), secret]`

The circuit recomputes both, verifies the commitment's Merkle path against the
current root, and binds the claimed nullifier to the secret. A Map stores spent
application nullifiers. The domains separate commitment and nullifier hashes;
they are fixture constants, not a production pool design or deployment domain.

## Nine cases

1. Register A commitment.
2. Register B commitment.
3. Consume A.
4. Consume A again: NIGHTPORT_NULLIFIER_USED.
5. Consume A using a forged nullifier: NIGHTPORT_NULLIFIER_BINDING.
6. Consume B with the wrong secret: NIGHTPORT_NOTE_SECRET.
7. Check B and forged nullifier remain unspent.
8. Consume B successfully.
9. Check A and B spent, forged nullifier absent, consumed count = 2.

The consume circuit deliberately writes the Map and consumed counter before
authentication assertions. Cases 5/6 therefore exercise rollback of real attempted
Map writes, not just a failure before mutation. Case 4 fails before that insertion
but after advancing the public step/private attempt counters. Retained state must
remain steps=3, consumed=1, private attempts=3 after all three rejections.

```powershell
.\scripts\dev.ps1 -Distro Ubuntu-24.04 -Fixture nullifier
# Or use scripts/start.ps1 and select "One-time consumption" / "널리파이어 1회 소비".
```

```bash
cd /mnt/c/Users/USER/source/NightPort-organized/report-server
node summarize-suites.mjs
node check-nullifier.mjs
```

Expected: 9/9 PASS, 6 independent call proofs, 3 expected device rejections,
9 execution comparisons MATCH. Reports contain test-private data. Use synthetic
secrets only. Expected rejections and restored observations are device reports,
not independent proofs. Independent verification covers individual call proofs,
not consensus, transactions racing each other, chain-level nullifiers, fee/signature
validation or asset transfers. The final circuits assert particular Map entries;
the scalar report is not a full Map snapshot.

한국어: 같은 노트를 두 번 소비하거나 임의의 널리파이어로 우회하는 경우를 거절하고,
실패 중 변경한 소비 기록을 복원한 뒤 다른 정상 노트를 소비하는 로컬 테스트입니다.
실제 차폐 풀·프로덕션 보안 설계·온체인 이중 지불 방지의 검증을 의미하지 않습니다.
