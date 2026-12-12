# Merkle membership: PC fixtures and typed witnesses

This page describes the PC-only fixture builder. Mobile support is implemented in
the released rc.2 APK: see [MEMBERSHIP-MOBILE.md](MEMBERSHIP-MOBILE.md).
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

이 빌더는 PC 준비만 수행합니다. 모바일 실행은 membership 런처로 별도 시작합니다.

## 모바일 연결

원본 alpha05의 transientHash/degradeToTransient 바인딩 제한은 NightPort의 별도
네이티브 해시 브리지로 연결했습니다. 구현·범위는 [모바일 가이드](MEMBERSHIP-MOBILE.md)를
참고하세요. PC에서 경로를 생성하는 것과 폰에서 증명하는 것은 별도 검사입니다.

leaf/path는 테스트 데이터입니다. PC가 만들고 번들로 보내므로 실제 비밀을 보호하는 지갑 witness 공급기로 쓰면 안 됩니다.

근거: https://github.com/midnightntwrk/midnight-ledger/blob/b5d3e965a18e4cac17fac4f38446fc55c524439a/transient-crypto/src/merkle_tree.rs (MerklePath::root), transient-crypto/src/hash.rs.
