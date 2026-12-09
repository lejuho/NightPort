# Merkle membership: PC fixtures and typed witnesses

This patch is preparation, NOT completed mobile membership support.
Pinned: Compact 0.31.0, runtime 0.16.0, Kuira 0.1.0-alpha05.

## 추가한 것

- `kind: typed` 정적 witness: 기존 typed 인자 스키마를 재사용합니다.
- PC와 Android에서 Bytes, Field, 배열, 구조체를 실제 JS 값으로 복원합니다.
- Android는 검증한 값으로 QuickJS witness 함수를 구성합니다. 임의 JS 문자열을 witness로 받지 않으며, 각 호출마다 새 값을 만듭니다. 기존 private state는 유지합니다.
- PC 검증기는 typed witness 메타데이터를 검사합니다. witness 값 자체가 요청대로 사용되었는지를 암호학적으로 보장한다는 뜻은 아닙니다.
- 실제 PC MerkleTree로 깊이 8의 경로를 생성합니다. 두 멤버 정상, leaf 불일치, 변조된 sibling, 이전 트리 루트, 정상 재실행의 6개 케이스입니다.
- 각 케이스는 새 트리에 고정 테스트 leaf 두 개를 넣고 검사합니다. 실패 이후 상태 롤백 검증이나 실제 지갑 경로 생성 테스트는 아닙니다.

## 실행

WSL Ubuntu-24.04의 report-server에서:

```bash
node --test membership.test.mjs
bash build-membership-pc.sh
```

현재 환경에서 컴파일러 실행은 WSL/E_ACCESSDENIED로 막혀 있으므로 Compact 컴파일 및 새 회로 실행은 사용자 환경에서 확인해야 합니다.

## 모바일 실행을 막는 부분

기존 alpha05의 SDK JS는 transientHash 네이티브 바인딩이 없으며 degradeToTransient는 입력을 그대로 돌려주는 임시 구현입니다. 머클 경로 검증은 공식 ledger의 MerklePath::root에서 두 연산을 모두 사용합니다. 삽입/루트 확인 성공은 이 경로까지 검증한 것이 아닙니다.

이 패치에는 새 암호 구현이나 결과 캐시를 넣지 않았습니다. SDK 네이티브/JNI 연산과 QuickJS 연결을 추가하고 PC 테스트 벡터와 비교한 뒤 APK 증명 테스트로 진행해야 합니다. 현 상태에서는 membership QR 실행을 완료 기능으로 노출하지 않습니다. 기존 merkle/map fixture에는 영향이 없습니다.

leaf/path는 테스트 데이터입니다. PC가 만들고 번들로 보내므로 실제 비밀을 보호하는 지갑 witness 공급기로 쓰면 안 됩니다.

근거: https://github.com/midnightntwrk/midnight-ledger/blob/b5d3e965a18e4cac17fac4f38446fc55c524439a/transient-crypto/src/merkle_tree.rs (MerklePath::root), transient-crypto/src/hash.rs.
