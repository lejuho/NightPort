// Shared verbatim with the QuickJS asset. No Node or Android dependencies.
function collectAssertions(expect, result, ledgerView) {
  let nodes=0;
  function encode(v,depth=0){
    if(depth>8||++nodes>512)throw Error('VALUE_LIMIT');
    if(v===null)return {kind:'null'};
    if(typeof v==='bigint')return {kind:'uint',value:v.toString()};
    if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0)return {kind:'enum',value:v};
    if(typeof v==='boolean')return {kind:'boolean',value:v};
    if(typeof v==='string'){if(v.length>4096)throw Error('STRING_LIMIT');return {kind:'string',value:v};}
    if(v instanceof Uint8Array){if(v.length>4096)throw Error('BYTES_LIMIT');return {kind:'bytes',hex:Array.from(v,b=>b.toString(16).padStart(2,'0')).join('')};}
    if(Array.isArray(v)){if(v.length>64)throw Error('ARRAY_LIMIT');return {kind:'array',items:v.map(x=>encode(x,depth+1))};}
    if(v&&typeof v==='object'){
      const keys=Object.keys(v);if(keys.length>32||keys.some(k=>['__proto__','constructor','prototype','__wbg_ptr'].includes(k)))throw Error('OBJECT_LIMIT');
      return {kind:'struct',fields:Object.fromEntries(keys.map(k=>[k,encode(v[k],depth+1)]))};
    }
    throw Error('UNSUPPORTED_VALUE');
  }
  function read(get){try{return encode(get());}catch(e){return {error:String(e.message||e).slice(0,160)};}}
  const out={};
  if(Object.prototype.hasOwnProperty.call(expect,'result'))out.result=read(()=>result);
  if(expect.ledger)out.ledger=Object.fromEntries(Object.keys(expect.ledger).map(p=>[p,read(()=>{
    let v=ledgerView;
    for(const k of p.split('.')){if(['__proto__','constructor','prototype'].includes(k)||v==null||!Object.prototype.hasOwnProperty.call(v,k))throw Error('MISSING_PATH');v=v[k];}
    return v;
  })]));
  return out;
}

globalThis.__nightportCollectAssertions=collectAssertions;
