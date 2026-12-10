import {argumentExpressions} from './typed-inputs.mjs';
const safe=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(s)&&!['__proto__','constructor','prototype','__nightport_capture'].includes(s);
export function validateWitness(w) {
  if(!w||typeof w!=='object'||Array.isArray(w))throw Error('Invalid witness spec');
  if(w.kind==='module'){
    if(Object.keys(w).sort().join(',')!=='export,kind'||!safe(w.export)||w.export.startsWith('__nightport_'))throw Error('Invalid module witness export');
  } else if(w.kind==='typed'){
    if(Object.keys(w).sort().join(',')!=='kind,value')throw Error('Invalid typed witness fields');
    argumentExpressions({args:[w.value],witnesses:{}});
  } else if(w.kind==='uint8'){
    if(Object.keys(w).sort().join(',')!=='kind,value'||typeof w.value!=='string'||!/^(0|[1-9][0-9]*)$/.test(w.value)||w.value.length>3||BigInt(w.value)>255n)throw Error('Invalid uint8 witness');
  } else if(w.kind==='counter-uint8'){
    if(Object.keys(w).sort().join(',')!=='field,kind'||!safe(w.field))throw Error('Invalid counter witness');
  } else throw Error('Unsupported witness kind');
}
export function applyWitness(w,state) {
  validateWitness(w);
  if(w.kind==='module')throw Error('Module witnesses require the portable JS dispatcher');
  if(w.kind==='typed')return [state,decodeTyped(w.value)];
  if(w.kind==='uint8')return [state,BigInt(w.value)];
  if(!state||typeof state!=='object'||Array.isArray(state))throw Error('Counter requires object private state');
  const old=Object.hasOwn(state,w.field)?state[w.field]:'0';
  if(typeof old!=='string'||!/^(0|[1-9][0-9]*)$/.test(old)||old.length>3||BigInt(old)>=255n)throw Error('Invalid/overflowing private counter');
  const next=BigInt(old)+1n;
  return [{...state,[w.field]:next.toString()},next];
}

function decodeTyped(v){
  switch(v.kind){
    case 'field':case 'uint64':return BigInt(v.value);
    case 'boolean':case 'string':return v.value;
    case 'bytes':return new Uint8Array(Buffer.from(v.hex,'hex'));
    case 'array':return v.items.map(decodeTyped);
    case 'struct':return Object.fromEntries(Object.entries(v.fields).map(([k,x])=>[k,decodeTyped(x)]));
    default:throw Error('Unsupported typed witness value');
  }
}
