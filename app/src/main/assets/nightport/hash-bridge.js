// NightPort -> SDK callback -> Kotlin -> JNI -> pinned Midnight Rust crypto.
// No PC answers are used for circuit hashing. Vectors are self-tests only.
(function(){
  const base=__compactRuntime;
  base.checkRuntimeVersion('0.16.0');
  const modulus=52435875175126190479447740508185965837690552500527637822603658699938581184513n;
  function hex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}
  function fieldHex(v){
    if(typeof v!=='bigint'||v<0n||v>=modulus)throw Error('Invalid transient field');
    const bytes=new Uint8Array(32);for(let i=0;i<32;i++){bytes[i]=Number(v&255n);v>>=8n;}return hex(bytes);
  }
  function call(request){
    const transport=globalThis.__witness___nightport_crypto;
    if(typeof transport!=='function')throw Error('NightPort native hash callback is missing');
    const raw=transport(JSON.stringify(request));
    if(typeof raw!=='string')throw Error('Invalid native hash transport');
    const parts=raw.split('|');
    if(parts.length!==3||parts[0]!=='null'||parts[1]!=='BYTES')throw Error('Invalid native hash envelope');
    const atoms=parts[2].split(',');
    if(atoms.length!==32||atoms.some(s=>! /^(0|[1-9][0-9]{0,2})$/.test(s)||Number(s)>255))throw Error('Invalid native hash bytes');
    let n=0n;for(let i=31;i>=0;i--)n=(n<<8n)+BigInt(atoms[i]);
    if(n>=modulus)throw Error('Native hash result out of range');
    return n;
  }
  function transientHash(type,value){
    const alignment=type.alignment(),atoms=type.toValue(value);
    // Current supported surface: Field and flat Field vectors/structs (<=64).
    // Byte packing and option alignments are intentionally not guessed.
    if(!Array.isArray(alignment)||alignment.length<1||alignment.length>64||alignment.some(a=>a.tag!=='atom'||a.value?.tag!=='field')||atoms.length!==alignment.length)
      throw Error('NightPort transientHash supports 1..64 field atoms only');
    const fields=atoms.map(atom=>{
      if(!(atom instanceof Uint8Array)||atom.length>32)throw Error('Invalid transient value atom');
      let n=0n;for(let i=atom.length-1;i>=0;i--)n=(n<<8n)+BigInt(atom[i]);return fieldHex(n);
    });
    return call({op:'transient',fields});
  }
  function degradeToTransient(bytes){
    if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('degradeToTransient requires Bytes<32>');
    return call({op:'degrade',bytes:hex(bytes)});
  }
  __compactRuntime=Object.assign({},base,{transientHash,degradeToTransient});
})();
