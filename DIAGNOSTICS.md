# Failure diagnostics / 실패 진단

Run in WSL:

```sh
nightport diagnose --session <session-UUID> --out diagnostics.json
nightport help diagnose
```

The output is a JSON diagnostic bundle, not a folder archive. Existing output files are never overwritten. --reports selects another reports/verified directory. No APK rebuild is needed.

Selected fields include case identifiers, error codes, stored verification verdicts, comparison/assertion statuses, assertion ordinal numbers (not paths or values), negative-control verdicts, selected device/APK/runtime metadata and required-report availability. Missing preflight means NOT_CHECKED. App metadata is self-reported, not attestation. Unknown statuses remain UNKNOWN. A successful export does not mean the session passed.

Default output excludes witness/input/private values, ledger snapshots, raw transactions, QR URLs/tokens, installation IDs, absolute source paths and error text. It does not copy arbitrary logs or bundle files. Case names, codes and device/version strings remain included: do not put secrets in metadata, and review before sharing. --include-error-text explicitly adds result error/message text (up to 8192 characters each), which can itself contain secrets or tokens. No automatic upload occurs.

Reads are limited to 8 MiB per JSON file and 1000 cases/checks. Missing, malformed, oversized and unsafe paths are recorded. This is a summary of existing PC reports, not a new cryptographic verification. Phone-only crashes and uploads that never reached the PC require separate device logs. Raw state, witness and transaction collection is intentionally unsupported.

기본 진단은 PC 보고서에서 필요한 판정만 추출합니다. 예상된 거절과 실제 실패를 구분하며, 실패한 assertion은 순번으로 표시합니다. 원본 summary/result와 순번을 대조하세요. 파일이 없거나 JSON이 손상되어도 그 상태를 기록합니다. 기존 파일을 덮어쓰지 않으므로 다시 실행할 때 새 출력 이름을 사용하세요.

기기·APK·런타임 정보는 보고된 값이며 원격 인증이 아닙니다. 증명 검증과 실행 비교의 신뢰 범위도 그대로 유지됩니다. 오류 원문이 필요할 때만 --include-error-text를 쓰고 공유 전에 내용을 확인하세요. 폰에서만 발생한 크래시나 미전송 로그는 이번 범위에 포함되지 않습니다.
