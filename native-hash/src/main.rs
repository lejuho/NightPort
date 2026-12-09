fn main()->Result<(),Box<dyn std::error::Error>> {
    let file=std::env::args().nth(1).ok_or("vector JSON required")?;
    let vectors:serde_json::Value=serde_json::from_str(&std::fs::read_to_string(file)?)?;
    let rows=vectors.as_array().ok_or("vector array required")?;
    if rows.is_empty(){return Err("empty vectors".into());}
    for (i,v) in rows.iter().enumerate(){
        let actual=nightport_hash::evaluate(&v["request"].to_string())?;
        if Some(actual.as_str())!=v["expected"].as_str(){return Err(format!("hash vector {i} mismatch").into());}
    }
    println!("PASS native Rust hash: {} PC WASM vectors",rows.len());
    Ok(())
}
