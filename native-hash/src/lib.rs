use base_crypto::hash::HashOutput;
use serde_json::Value;
use transient_crypto::{curve::Fr, hash::{degrade_to_transient, transient_hash}};

fn bytes32(v: &Value) -> Result<[u8; 32], String> {
    let s = v.as_str().ok_or("hex string required")?;
    if s.len()!=64 || !s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)) {
        return Err("canonical 32-byte hex required".into());
    }
    hex::decode(s).map_err(|e|e.to_string())?.try_into().map_err(|_|"32 bytes required".into())
}

// Fixed wire format: canonical LE field bytes, no JSON number precision loss.
// Only field-element transient hashing is exposed; other alignment types fail
// in the JS bridge rather than silently receiving different encodings.
pub fn evaluate(raw: &str) -> Result<String, String> {
    if raw.len()>16384 {return Err("request too large".into());}
    let v:Value=serde_json::from_str(raw).map_err(|e|e.to_string())?;
    let o=v.as_object().ok_or("object required")?;
    if o.len()!=2 {return Err("unexpected request fields".into());}
    let result=match v["op"].as_str() {
        Some("transient") => {
            let fields=v["fields"].as_array().ok_or("fields required")?;
            if fields.is_empty() || fields.len()>64 {return Err("1..64 fields required".into());}
            let input=fields.iter().map(|x| {
                Fr::from_le_bytes(&bytes32(x)?).ok_or_else(||"field out of range".to_string())
            }).collect::<Result<Vec<_>,String>>()?;
            transient_hash(&input)
        },
        Some("degrade") => degrade_to_transient(HashOutput(bytes32(&v["bytes"])?)),
        _=>return Err("unsupported hash operation".into())
    };
    Ok(hex::encode(result.as_le_bytes()))
}

#[cfg(target_os="android")]
#[unsafe(no_mangle)]
pub extern "system" fn Java_com_kuiralabs_starter_counter_NightPortCrypto_nativeHash(
    mut env:jni::JNIEnv, _this:jni::objects::JObject, input:jni::objects::JString
) -> jni::sys::jstring {
    // Never unwind across JNI. Errors are data and are rejected by Kotlin.
    let result=std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| -> Result<String,String> {
        let raw:String=env.get_string(&input).map_err(|e|e.to_string())?.into();
        evaluate(&raw)
    }));
    let response=match result {
        Ok(Ok(hex))=>serde_json::json!({"hex":hex}),
        Ok(Err(e))=>serde_json::json!({"error":e}),
        Err(_)=>serde_json::json!({"error":"native hash panic"})
    }.to_string();
    match env.new_string(response) {
        Ok(s)=>s.into_raw(),
        Err(_)=>{let _=env.throw_new("java/lang/IllegalStateException","Native hash response allocation failed");std::ptr::null_mut()}
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn rejects_bad_requests(){
        for s in ["null","{}",r#"{"op":"other","bytes":"00"}"#,r#"{"op":"transient","fields":[]}"#] {
            assert!(evaluate(s).is_err());
        }
        let v=serde_json::json!({"op":"transient","fields":["ff".repeat(32)]});
        assert!(evaluate(&v.to_string()).is_err());
        assert!(evaluate(&serde_json::json!({"op":"degrade","bytes":"ff".repeat(32)}).to_string()).is_ok());
    }
}
