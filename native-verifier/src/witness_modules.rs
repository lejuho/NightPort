use anyhow::{ensure, Result};
use serde_json::Value;

pub fn validate(spec: &Value) -> Result<()> {
    ensure!(spec.as_object().map(|v|v.len()) == Some(2) && spec["kind"] == "module", "invalid module witness fields");
    let name = spec["export"].as_str().unwrap_or("");
    ensure!(!name.is_empty() && name.len() <= 64 && name.bytes().enumerate().all(|(i,b)| b == b'_' || b.is_ascii_alphabetic() || (i > 0 && b.is_ascii_digit()))
        && !["__proto__", "constructor", "prototype"].contains(&name) && !name.starts_with("__nightport_"), "invalid module witness export");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn module_spec_is_only_a_validated_selector() {
        assert!(validate(&json!({"kind":"module","export":"nextCounter"})).is_ok());
        for name in ["", "../file", "constructor", "__nightport_capture", "1invalid"] {
            assert!(validate(&json!({"kind":"module","export":name})).is_err());
        }
        assert!(validate(&json!({"kind":"module","export":"nextCounter","code":"anything"})).is_err());
        assert!(validate(&json!({"kind":"module","export":12})).is_err());
    }
}
