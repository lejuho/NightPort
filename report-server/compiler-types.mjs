import {readFile} from 'node:fs/promises';
import {validateWitness} from './witness-policy.mjs';
import {argumentExpressions} from './typed-inputs.mjs';
const safe=n=>typeof n==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(n)&&!['__proto__','constructor','prototype','__nightport_capture','__nightport_crypto'].includes(n);
// Preserve compiler Uint bounds before JSON numbers can lose precision.
export async function compilerInfo(file){const text=(await readFile(file,'utf8')).replace(/^\uFEFF/,'');return JSON.parse(text.replace(/("maxval"\s*:\s*)([0-9]+)(?=\s*[,}])/g,(_,prefix,n)=>prefix+(Number.isSafeInteger(Number(n))?n:JSON.stringify(n))));}
function bound(v){if(typeof v==='number'&&!Number.isSafeInteger(v))throw Error('Imprecise compiler Uint bound');if(!/^(0|[1-9][0-9]*)$/.test(String(v)))throw Error('Invalid compiler Uint bound');const n=BigInt(v);if(n>18446744073709551615n)throw Error('Uint above 64 bits is unsupported');return n;}
export function typeShape(t,depth=0){
 if(!t||depth>8)throw Error('Unsupported compiler type or nesting');
 switch(t['type-name']){
  case 'Uint':return {kind:'uint64',max:bound(t.maxval).toString(),value:'TODO'};
  case 'Field':return {kind:'field',value:'TODO'};
  case 'Boolean':return {kind:'boolean',value:'TODO'};
  case 'Bytes':if(!Number.isInteger(t.length)||t.length<0||t.length>4096)throw Error('Bytes length exceeds runner support');return {kind:'bytes',bytes:t.length,hex:'TODO'};
  case 'Opaque':if((t.tsType??t.name)!=='string'||(t.tsType!==undefined&&t.name!==undefined&&t.tsType!==t.name))throw Error('Unsupported opaque compiler type: '+(t.tsType??t.name));return {kind:'string',value:'TODO'};
  case 'Vector':if(!Number.isInteger(t.length)||t.length<0||t.length>64)throw Error('Vector length exceeds runner support');return {kind:'array',length:t.length,item:typeShape(t.type,depth+1)};
  case 'Tuple':if(!Array.isArray(t.types)||t.types.length>64)throw Error('Unsupported tuple');return {kind:'array',items:t.types.map(x=>typeShape(x,depth+1))};
  case 'Struct':{
   if(!Array.isArray(t.elements)||t.elements.length>32||t.elements.some(e=>!safe(e.name))||new Set(t.elements.map(e=>e.name)).size!==t.elements.length)throw Error('Unsupported struct fields');
   return {kind:'struct',fields:Object.fromEntries(t.elements.map(e=>[e.name,typeShape(e.type,depth+1)]))};
  }
  default:throw Error('Unsupported compiler type: '+t['type-name']);
 }
}
function match(shape,v,label){
 if(v?.kind!==shape.kind)throw Error(label+': expected '+shape.kind);
 if(shape.kind==='uint64'&&BigInt(v.value)>BigInt(shape.max))throw Error(label+': exceeds compiler Uint bound '+shape.max);
 if(shape.kind==='bytes'&&v.hex.length!==shape.bytes*2)throw Error(label+': expected Bytes<'+shape.bytes+'>');
 if(shape.kind==='array'){
  if(v.items.length!==(shape.length??shape.items.length))throw Error(label+': incorrect array length');
  v.items.forEach((x,i)=>match(shape.item??shape.items[i],x,label+'['+i+']'));
 }
 if(shape.kind==='struct'){
  if(Object.keys(v.fields).sort().join(',')!==Object.keys(shape.fields).sort().join(','))throw Error(label+': incorrect struct fields');
  for(const [k,s] of Object.entries(shape.fields))match(s,v.fields[k],label+'.'+k);
 }
}
export function witnessSupport(w){
 if(!safe(w.name)||w.name.startsWith('__nightport_')||!Array.isArray(w.arguments)||w.arguments.length>16)throw Error('Unsupported witness name or argument count: '+w.name);
 const argumentsShape=w.arguments.map(a=>typeShape(a.type));
 const shape=typeShape(w['result type']);
 return {name:w.name,kinds:w.arguments.length?['module']:shape.kind==='uint64'&&shape.max==='255'?['typed','uint8','counter-uint8','module']:['typed','module'],valueShape:shape,argumentsShape};
}
export function validateCompilerWitnesses(info,test){
 const ws=info.witnesses??[];
 if(!Array.isArray(ws)||ws.length>16||new Set(ws.map(w=>w.name)).size!==ws.length)throw Error('Invalid compiler witnesses');
 if(!test.witnesses||Object.keys(test.witnesses).sort().join(',')!==ws.map(w=>w.name).sort().join(','))throw Error('Witness names do not match compiler metadata');
 for(const w of ws){
  const supported=witnessSupport(w),spec=test.witnesses[w.name];validateWitness(spec);
  if(!supported.kinds.includes(spec.kind))throw Error(w.name+': supported witness kinds: '+supported.kinds.join(', '));
  if(spec.kind==='typed')match(supported.valueShape,spec.value,'witness '+w.name);
 }
}
export function validateCompilerArguments(c,test){
 if(c.arguments.length!==test.args.length)throw Error('Circuit argument count mismatch');
 argumentExpressions(test);
 c.arguments.forEach((a,i)=>match(typeShape(a.type),test.args[i],'argument '+a.name));
}
