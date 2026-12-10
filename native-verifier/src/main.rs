mod typed_arguments;
mod witness_modules;
use anyhow::{Context, Result, bail, ensure};
use base_crypto::signatures::Signature;
use ledger::structure::{ProofMarker, ProofVersioned, Transaction};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{fs, path::{Path, PathBuf}, time::Instant};
use storage::db::InMemoryDB;
use transient_crypto::{commitment::{Pedersen, PedersenRandomness}, proofs::{Proof, VerifierKey, PARAMS_VERIFIER}};

type Tx = Transaction<Signature, ProofMarker, PedersenRandomness, InMemoryDB>;
const REV: &str = "b5d3e965a18e4cac17fac4f38446fc55c524439a";
fn hash(bytes: &[u8]) -> String { hex::encode(Sha256::digest(bytes)) }
fn read_json(path: &Path) -> Result<Value> {
    let s = fs::read_to_string(path)?;
    Ok(serde_json::from_str(s.trim_start_matches('\u{feff}'))?)
}
fn string(v: &Value) -> Result<&str> { v.as_str().context("필수 문자열이 없습니다") }
fn fixture_file(root: &Path, name: &str) -> Result<PathBuf> {
    ensure!(!name.is_empty() && !name.contains('\\') && !name.contains(':'), "잘못된 파일 경로");
    ensure!(name.split('/').all(|p| !p.is_empty() && p != "." && p != ".."), "잘못된 파일 경로");
    let root = root.canonicalize()?;
    let path = root.join(name).canonicalize()?;
    ensure!(path.starts_with(root), "번들 밖의 파일입니다");
    Ok(path)
}

fn decimal(v: &Value, bits: u32) -> Result<()> {
    let s = string(v)?;
    ensure!(!s.is_empty() && s.len() <= 20 && s.bytes().all(|b| b.is_ascii_digit()) && (s == "0" || !s.starts_with('0')), "10진 문자열 필요");
    let n: u64 = s.parse().context("정수 범위 초과")?;
    ensure!(bits == 64 || n < (1u64 << bits), "정수 범위 초과");
    Ok(())
}

fn selected_circuit(index: &Value) -> Result<&Value> {
    let circuits = index["contract"]["circuits"].as_array().context("circuits required")?;
    ensure!(!circuits.is_empty() && circuits.len() <= 16, "1..16 circuits required");
    let mut names = std::collections::BTreeSet::new();
    for c in circuits {
        let name = string(&c["name"])?;
        ensure!(!name.is_empty() && name.len() <= 64 && !["__proto__", "constructor", "prototype"].contains(&name)
            && name.bytes().enumerate().all(|(i,b)| b == b'_' || b.is_ascii_alphabetic() || (i > 0 && b.is_ascii_digit())), "invalid circuit name");
        ensure!(names.insert(name), "duplicate circuit name");
    }
    let cases = index["cases"].as_array().context("cases required")?;
    ensure!(cases.len() == 1 && cases[0]["expect"]["outcome"] == "prove", "one prove case required");
    let wanted = string(&cases[0]["circuit"])?;
    circuits.iter().find(|c| c["name"].as_str() == Some(wanted)).context("unknown case circuit")
}

fn verify(input: &Path, fixture: &Path) -> Result<Value> {
    let index_bytes = fs::read(input.join("bundle-index.json"))?;
    let index = read_json(&input.join("bundle-index.json"))?;
    let manifest = read_json(&fixture.join("manifest.json"))?;
    ensure!(index["schema"] == 2 && index["protocol"] == "midnight-mobile-test/2", "지원하지 않는 번들");
    for field in ["compatibility", "contract", "environment", "cases"] {
        ensure!(index[field] == manifest[field], "PC manifest와 {field} 불일치");
    }
    ensure!(index["compatibility"]["compactc"] == "0.31.0"
        && index["compatibility"]["compactRuntime"] == "0.16.0"
        && index["compatibility"]["kuira"] == "0.1.0-alpha05", "이번 검증기는 현재 counter fixture 전용입니다");
    let circuit = selected_circuit(&index)?;
    let circuit_name = string(&circuit["name"])?;
    let contract_name = string(&index["contract"]["name"])?;
    let cases = index["cases"].as_array().context("cases required")?;
    typed_arguments::validate(&cases[0]["args"])?;
    let witnesses = cases[0]["witnesses"].as_object().context("witness 객체 필요")?;
    ensure!(witnesses.len() <= 16, "witness는 최대 16개");
    for (name, spec) in witnesses {
        ensure!(!name.is_empty() && name.len() <= 64 && name.bytes().enumerate().all(|(i,b)| b == b'_' || b.is_ascii_alphabetic() || (i > 0 && b.is_ascii_digit())) && !["__proto__", "constructor", "prototype"].contains(&name.as_str()), "잘못된 witness 이름");
        match spec["kind"].as_str() {
            Some("module") => witness_modules::validate(spec)?,
            Some("typed") => {
                ensure!(spec.as_object().map(|o|o.len())==Some(2) && spec.get("value").is_some(), "invalid typed witness fields");
                typed_arguments::validate(&serde_json::json!([spec["value"].clone()]))?;
            }
            Some("uint8") => { ensure!(spec.as_object().map(|o|o.len())==Some(2), "invalid witness fields"); decimal(&spec["value"],8)?; }
            Some("counter-uint8") => {
                ensure!(spec.as_object().map(|o|o.len())==Some(2), "invalid counter witness fields");
                let field=string(&spec["field"])?;
                ensure!(!field.is_empty() && field.len()<=64 && !["__proto__","prototype","constructor","__nightport_capture"].contains(&field)
                    && field.bytes().enumerate().all(|(i,b)| b==b'_' || b.is_ascii_alphabetic() || (i>0&&b.is_ascii_digit())), "invalid counter field");
            }
            _ => bail!("unsupported witness kind"),
        }
    }
    let vk_path = string(&circuit["verifier"])?;
    let files = index["files"].as_array().context("files 누락")?;
    let mut seen = std::collections::BTreeSet::new();
    for entry in files {
        let name = string(&entry["path"])?;
        ensure!(seen.insert(name), "중복 파일 경로");
        let bytes = fs::read(fixture_file(fixture, name)?)?;
        ensure!(entry["bytes"].as_u64() == Some(bytes.len() as u64), "파일 크기 불일치: {name}");
        ensure!(string(&entry["sha256"])? == hash(&bytes), "파일 해시 불일치: {name}");
    }
    for name in [string(&index["contract"]["js"])?, string(&circuit["prover"])?, vk_path, string(&circuit["zkir"])?] {
        ensure!(seen.contains(name), "필수 파일 색인 누락: {name}");
    }
    let vk_bytes = fs::read(fixture_file(fixture, vk_path)?)?;
    let vk: VerifierKey = serialize::tagged_deserialize(vk_bytes.as_slice())?;
    let encoded = fs::read_to_string(input.join("proven.tx.hex"))?;
    let raw = hex::decode(encoded.trim().trim_start_matches("0x"))?;
    let tx: Tx = serialize::tagged_deserialize(raw.as_slice()).context("트랜잭션 역직렬화 실패")?;
    let Transaction::Standard(stx) = &tx else { bail!("일반 트랜잭션만 지원합니다") };
    ensure!(stx.network_id == string(&index["environment"]["networkId"])?, "네트워크 불일치");
    ensure!(stx.guaranteed_coins.is_none() && stx.fallible_coins.is_empty(), "ZSwap 증명은 이번 범위에서 제외합니다");
    let intents: Vec<_> = tx.intents().collect();
    ensure!(intents.len() == 1, "intent 하나만 지원합니다");
    let (segment, intent) = &intents[0];
    ensure!(intent.dust_actions.is_none(), "DUST 증명은 이번 범위에서 제외합니다");
    ensure!(intent.guaranteed_unshielded_offer.is_none() && intent.fallible_unshielded_offer.is_none(), "자산 전송은 지원하지 않습니다");
    ensure!(intent.actions.len() == 1, "action 하나만 지원합니다");
    let calls: Vec<_> = intent.calls().collect();
    ensure!(calls.len() == 1, "컨트랙트 호출 하나가 필요합니다");
    let call = calls[0];
    ensure!(hex::encode(call.address.0.0) == string(&index["environment"]["contractAddress"])?, "컨트랙트 주소 불일치");
    ensure!(call.entry_point.0.as_slice() == circuit_name.as_bytes(), "ENTRY_POINT_MISMATCH");
    // 공개 입력은 휴대폰 JSON이 아니라 받은 트랜잭션에서 직접 계산합니다.
    let inputs = call.public_inputs(Pedersen::from(intent.binding_commitment));
    let ProofVersioned::V2(proof) = &call.proof else {
        bail!("지원하지 않는 증명 버전입니다");
    };
    ensure!(!proof.0.is_empty() && !inputs.is_empty(), "비어 있는 증명/공개 입력");
    let started = Instant::now();
    // Ledger wellFormed의 feature 분기를 거치지 않고 실제 암호학적 verifier를 호출합니다.
    vk.verify(&PARAMS_VERIFIER, proof, inputs.clone().into_iter())
        .map_err(|e| anyhow::anyhow!("PROOF_VERIFICATION_FAILED: {e}"))?;
    let verify_ms = started.elapsed().as_millis();
    let zero = Proof(vec![0u8; proof.0.len()]);
    ensure!(vk.verify(&PARAMS_VERIFIER, &zero, inputs.clone().into_iter()).is_err(), "검증기 이상: 0 증명을 허용했습니다");
    let mut changed = proof.clone();
    let last = changed.0.len() - 1;
    changed.0[last] ^= 1;
    ensure!(vk.verify(&PARAMS_VERIFIER, &changed, inputs.clone().into_iter()).is_err(), "검증기 이상: 변조 증명을 허용했습니다");
    let mut altered_call = (*call).clone();
    altered_call.address.0.0[0] ^= 1;
    let changed_inputs = altered_call.public_inputs(Pedersen::from(intent.binding_commitment));
    ensure!(inputs != changed_inputs, "변조 공개 입력이 바뀌지 않았습니다");
    ensure!(vk.verify(&PARAMS_VERIFIER, proof, changed_inputs.into_iter()).is_err(), "검증기 이상: 다른 주소의 공개 입력을 허용했습니다");
    Ok(json!({
        "schema":1,"status":"PASS","independentlyVerified":true,
        "adapterVersion":5,"contractName":contract_name,"circuitId":circuit_name,
        "scope":"single-contract-call-proof-only","submitted":false,
        "ledgerRevision":REV,"verifier":"native VerifierKey::verify",
        "transactionSha256":hash(&raw),"bundleIndexSha256":hash(&index_bytes),
        "verifierKeySha256":hash(&vk_bytes),"segment":segment,
        "proofBytes":proof.0.len(),"transactionBytes":raw.len(),"publicInputCount":inputs.len(),
        "verifyMs":verify_ms,"negativeControls":{"zeroProof":"REJECTED","changedProof":"REJECTED","changedAddress":"REJECTED"},
        "notChecked":["ledger state transition","fees and signatures","on-chain deployment","source reproducibility","golden execution equivalence","requested argument/witness equivalence"]
    }))
}

fn main() {
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    if args.len() != 3 {
        eprintln!("사용법: nightport-native-verifier <verification-input> <fixture> <report.json>");
        std::process::exit(2);
    }
    if let Err(error) = fs::write(&args[2], "{\"status\":\"NOT_RUN\",\"independentlyVerified\":false}") {
        eprintln!("보고서 초기화 실패: {error}"); std::process::exit(2);
    }
    let outcome = verify(Path::new(&args[0]), Path::new(&args[1]));
    let report = match &outcome {
        Ok(value) => value.clone(),
        Err(error) => json!({"schema":1,"status":"FAIL","independentlyVerified":false,"submitted":false,"ledgerRevision":REV,"error":format!("{error:#}")})
    };
    let text = serde_json::to_string_pretty(&report).expect("JSON report");
    if let Err(error) = fs::write(&args[2], &text) {
        eprintln!("보고서 저장 실패: {error}"); std::process::exit(2);
    }
    println!("{text}");
    if outcome.is_err() { std::process::exit(1); }
}

#[cfg(test)]
mod circuit_tests {
    use super::*;
    #[test]
    fn selects_by_case_not_position() {
        let mut index = json!({"contract":{"circuits":[{"name":"increment"},{"name":"add"}]},
            "cases":[{"circuit":"add","expect":{"outcome":"prove"}}]});
        assert_eq!(selected_circuit(&index).unwrap()["name"], "add");
        index["cases"][0]["circuit"] = json!("missing");
        assert!(selected_circuit(&index).is_err());
        index["cases"][0]["circuit"] = json!("increment");
        index["contract"]["circuits"][1]["name"] = json!("increment");
        assert!(selected_circuit(&index).is_err());
    }
}
