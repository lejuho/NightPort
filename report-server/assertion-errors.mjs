// Explicit upstream assertion labels; never infer a rejection from arbitrary errors.
export function validateAssertionErrors(rules,circuits){
  if(rules===undefined)return [];
  if(!Array.isArray(rules)||rules.length<1||rules.length>32)throw Error('assertionErrors must contain 1..32 rules');
  const seen=new Set(),codes=new Set();
  for(const r of rules){
    if(!r||Object.keys(r).sort().join(',')!=='circuit,code,message'||!circuits.includes(r.circuit)||
       typeof r.message!=='string'||!r.message.length||r.message.length>512||/[\r\n\u0000]/.test(r.message)||
       r.message.startsWith('NIGHTPORT_')||!/^NIGHTPORT_[A-Z0-9_]{1,80}$/.test(r.code??''))throw Error('Invalid assertionErrors rule');
    const id=JSON.stringify([r.circuit,r.message]);
    if(seen.has(id)||codes.has(r.code))throw Error('Duplicate/ambiguous assertionErrors rule');seen.add(id);codes.add(r.code);
  }
  return rules;
}
export function assertionErrorProgram(rules,circuits){
  const checked=validateAssertionErrors(rules,circuits);if(!checked.length)return '';
  return `\n// Exact upstream assertion message mapping declared by the test configuration.
;Contract=class extends Contract {
 constructor(...args){
  super(...args);
  const rules=${JSON.stringify(checked)};
  for(const circuit of [...new Set(rules.map(r=>r.circuit))]){
   const original=this.impureCircuits[circuit];
   if(typeof original!=='function')throw Error('ASSERTION_MAPPING_CIRCUIT_MISSING');
   const failure=e=>{
    const rule=rules.find(r=>r.circuit===circuit&&e instanceof __compactRuntime.CompactError&&e.name==='CompactError'&&e.message==='failed assert: '+r.message);
    if(rule){e.message='failed assert: '+rule.code;}
    throw e;
   };
   this.impureCircuits[circuit]=(...a)=>{
    let result;
    try{result=original(...a);}catch(e){return failure(e);}
    return result&&typeof result.then==='function'?result.then(x=>x,failure):result;
   };
  }
 }
};\n`;
}
