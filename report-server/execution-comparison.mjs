import {createHash} from 'node:crypto';
const fields=['input','output','public_transcript','private_transcript_outputs'];
export function canonical(v) {
  if(v===null||typeof v==='boolean'||typeof v==='string')return JSON.stringify(v);
  if(typeof v==='number'&&Number.isSafeInteger(v))return String(v);
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
  if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  throw Error('비교 데이터에 지원하지 않는 값이 있습니다.');
}
const hash=v=>createHash('sha256').update(canonical(v)).digest('hex');
export function proofData(value) {
  if(!value||typeof value!=='object'||fields.some(k=>!Object.hasOwn(value,k)))throw Error('proof_data 필수 필드 누락');
  if(Object.keys(value).length!==4)throw Error('proof_data 추가 필드');
  canonical(value);
  return value;
}
export function compareExecution(reference,actual) {
  if(!reference)return {status:'NOT_CHECKED'};
  const base={scope:'reported-execution-vs-node-reference',trust:'device-reported-comparison',transactionBindingChecked:false};
  try {
    if(reference.outcome==='error') {
      let match=actual?.outcome==='error'&&actual.stage==='execute'&&actual.errorType==='CircuitExecutionException'&&actual.errorCode===reference.errorCode;
      if(reference.scenarioState)match=match&&canonical(reference.scenarioState)===canonical(actual?.scenarioState)&&canonical(reference.ledger)===canonical(actual?.ledger);
      return {...base,status:match?'MATCH':'MISMATCH',compared:reference.scenarioState?['assertion-outcome','ledger','scenarioState']:['assertion-outcome'],
        ...(reference.scenarioState?{scenarioState:{expected:reference.scenarioState,actual:actual?.scenarioState},ledger:{expected:reference.ledger,actual:actual?.ledger}}:{}),referenceSha256:hash(reference)};
    }
    const wanted=proofData(reference.proofData),got=proofData(actual?.proofData);
    if(reference.assertionObservations && canonical(reference.assertionObservations)!==canonical(actual?.assertionObservations))return {...base,status:'MISMATCH',differentFields:['assertionObservations']};
    const differences=fields.filter(k=>canonical(wanted[k])!==canonical(got[k]));
    if(reference.scenarioState&&canonical(reference.scenarioState)!==canonical(actual?.scenarioState))differences.push('scenarioState');
    if(reference.ledger&&canonical(reference.ledger)!==canonical(actual?.ledger))differences.push('ledger');
    return {...base,status:actual?.outcome==='success'&&differences.length===0?'MATCH':'MISMATCH',compared:fields,
      ...(reference.scenarioState?{scenarioState:{expected:reference.scenarioState,actual:actual?.scenarioState}}:{}),
      ledger:reference.ledger?{expected:reference.ledger,actual:actual?.ledger}:undefined,differentFields:differences,referenceSha256:hash(wanted),deviceSha256:hash(got)};
  }catch{return {...base,status:'MISMATCH',reason:'MISSING_OR_INVALID_EXECUTION_DATA'};}
}
