use anyhow::{ensure, Context, Result};
use serde_json::Value;

fn fields(v: &Value, names: &[&str]) -> Result<()> {
    let m = v.as_object().context("typed argument object required")?;
    ensure!(m.len() == names.len() && names.iter().all(|k| m.contains_key(*k)), "unexpected argument fields");
    Ok(())
}
fn name(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && !["__proto__", "constructor", "prototype"].contains(&s)
        && s.bytes().enumerate().all(|(i,b)| b == b'_' || b.is_ascii_alphabetic() || (i > 0 && b.is_ascii_digit()))
}
fn value(v: &Value, depth: usize, nodes: &mut usize) -> Result<()> {
    *nodes += 1;
    ensure!(depth <= 8 && *nodes <= 256, "argument complexity exceeded");
    match v["kind"].as_str().context("kind required")? {
        "uint64" => { fields(v, &["kind", "value"])?; super::decimal(&v["value"], 64)?; }
        "boolean" => { fields(v, &["kind", "value"])?; ensure!(v["value"].is_boolean(), "boolean required"); }
        "bytes" => {
            fields(v, &["kind", "hex"])?;
            let s = v["hex"].as_str().context("hex string required")?;
            ensure!(s.len() <= 8192 && s.len() % 2 == 0 && s.bytes().all(|b| b.is_ascii_hexdigit()), "invalid bytes");
        }
        "array" => {
            fields(v, &["kind", "items"])?;
            let items = v["items"].as_array().context("items required")?;
            ensure!(items.len() <= 64, "too many items");
            for item in items { value(item, depth + 1, nodes)?; }
        }
        "struct" => {
            fields(v, &["kind", "fields"])?;
            let members = v["fields"].as_object().context("fields required")?;
            ensure!(members.len() <= 32, "too many fields");
            for (key,item) in members { ensure!(name(key), "unsafe field name"); value(item, depth + 1, nodes)?; }
        }
        _ => anyhow::bail!("unsupported argument kind"),
    }
    Ok(())
}
pub fn validate(args: &Value) -> Result<()> {
    let args = args.as_array().context("args required")?;
    ensure!(args.len() <= 16, "too many args");
    let mut nodes = 0;
    for arg in args { value(arg, 0, &mut nodes)?; }
    Ok(())
}

#[cfg(test)]
mod tests {
    #[test]
    fn shared_vectors() {
        let vectors: serde_json::Value = serde_json::from_str(include_str!("../../report-server/type-vectors.json")).unwrap();
        for case in vectors.as_array().unwrap() {
            assert_eq!(super::validate(&case["args"]).is_ok(), case["valid"].as_bool().unwrap(), "{}", case["name"]);
        }
    }
}
