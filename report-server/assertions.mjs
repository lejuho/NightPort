import {collectAssertions} from './assertion-values.mjs';
import {canonical} from './execution-comparison.mjs';
export const hasAssertions=e=>e&&(['result','ledger'].some(k=>Object.hasOwn(e,k)));
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const safe=k=>/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(k)&&!['__proto__','constructor','prototype','__wbg_ptr'].includes(k);
export function validateAssertions(e){
 if(!hasAssertions(e))return;
 if(e.outcome!=='prove')throw Error('Value assertions currently require outcome prove');
 let nodes=0;
 function value(v,d=0){
  if(!obj(v)||d>8||++nodes>512)throw Error('Invalid assertion value/limit');
  const keys=Object.keys(v).sort().join(',');let ok=false;
  switch(v.kind){
   case 'null':ok=keys==='kind';break;
   case 'uint':ok=keys==='kind,value'&&typeof v.value==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(v.value);break;
   case 'enum':ok=keys==='kind,value'&&Number.isSafeInteger(v.value)&&v.value>=0;break;
   case 'boolean':ok=keys==='kind,value'&&typeof v.value==='boolean';break;
   case 'string':ok=keys==='kind,value'&&typeof v.value==='string'&&v.value.length<=4096;break;
   case 'bytes':ok=keys==='hex,kind'&&typeof v.hex==='string'&&/^(?:[0-9a-f]{2}){0,4096}$/.test(v.hex);break;
   case 'array':ok=keys==='items,kind'&&Array.isArray(v.items)&&v.items.length<=64;if(ok)v.items.forEach(x=>value(x,d+1));break;
   case 'struct':ok=keys==='fields,kind'&&obj(v.fields)&&Object.keys(v.fields).length<=32&&Object.keys(v.fields).every(safe);if(ok)Object.values(v.fields).forEach(x=>value(x,d+1));break;
  }
  if(!ok)throw Error('Invalid assertion value: '+v.kind);
 }
 if(Object.hasOwn(e,'result'))value(e.result);
 if(Object.hasOwn(e,'ledger')){
  if(!obj(e.ledger)||!Object.keys(e.ledger).length||Object.keys(e.ledger).length>16)throw Error('Invalid assertion ledger');
  for(const [p,v] of Object.entries(e.ledger)){
   if(p.split('.').length>8||!p.split('.').every(safe))throw Error('Unsafe assertion path: '+p);
   value(v);
  }
 }
}
export function observeAssertions(e,r,ledger,state){
 if(!hasAssertions(e))return {};
 return {assertionObservations:collectAssertions(e,r.result,e.ledger?ledger(state):{})};
}
export function evaluateAssertions(expect,reference,execution,comparison){
 if(!hasAssertions(expect))return {status:'NOT_REQUESTED',checks:[]};
 validateAssertions(expect);
 const checks=[];
 function add(path,wanted,pc,device){
  const equal=x=>{try{return canonical(x)===canonical(wanted);}catch{return false;}};
  const pcMatch=equal(pc),deviceMatch=equal(device);
  checks.push({path,status:pcMatch&&deviceMatch?'PASS':'FAIL',expected:wanted,pcActual:pc??{error:'MISSING_OBSERVATION'},deviceActual:device??{error:'MISSING_OBSERVATION'},pcMatch,deviceMatch});
 }
 const pc=reference?.assertionObservations,phone=execution?.assertionObservations;
 if(Object.hasOwn(expect,'result'))add('result',expect.result,pc?.result,phone?.result);
 for(const [p,v] of Object.entries(expect.ledger??{}))add('ledger.'+p,v,pc?.ledger?.[p],phone?.ledger?.[p]);
 return {status:checks.every(c=>c.status==='PASS')&&comparison?.status==='MATCH'?'PASS':'FAIL',scope:'pc-and-device-reported-values',transactionBindingChecked:false,checks};
}
