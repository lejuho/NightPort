import {argumentExpressions} from './typed-inputs.mjs';
const empty=()=>({kind:'struct',fields:{}});
export function constructorArity(source){
 const m=/initialState\(\.\.\.([A-Za-z_][A-Za-z0-9_]*)\)\s*\{\s*if\s*\(\1\.length\s*!==\s*([0-9]+)\)/.exec(source);
 return m&&Number(m[2])>=1?Number(m[2])-1:null;
}
export function validateConstructorArity(source,args){
 const count=constructorArity(source);
 if(count===null&&args.length)throw Error('Unsupported constructor layout; cannot validate argument count');
 if(count!==null&&count!==args.length)throw Error(`Constructor expects ${count} typed arguments; received ${args.length}`);
}
export function validateEnvironmentInitialization(e){
 if(!e||!Array.isArray(e.constructorArgs))throw Error('constructorArgs must be a typed array');
 argumentExpressions({args:e.constructorArgs,witnesses:{}});
 const s=e.initialPrivateState;
 if(typeof s==='string'){if(s.trim()!=='{}')throw Error('Raw JavaScript private state is unsupported');return;}
 if(s?.kind!=='struct')throw Error('Initial private state must be a typed struct');
 argumentExpressions({args:[s],witnesses:{}});
}
export function initializationEnvironment(config){
 if(config===undefined)return {constructorArgs:[],initialPrivateState:'{}'};
 if(!config||typeof config!=='object'||Array.isArray(config)||Object.keys(config).some(k=>!['constructorArgs','privateState'].includes(k)))throw Error('Invalid initialization settings');
 const e={constructorArgs:config.constructorArgs??[],initialPrivateState:config.privateState??empty()};
 // New configs never accept executable strings, including the legacy empty-string form.
 if(typeof e.initialPrivateState==='string')throw Error('Use a typed struct for initialization.privateState');
 validateEnvironmentInitialization(e);return e;
}
export function decodeInitialValue(v){
 switch(v.kind){
  case 'uint64':case 'field':return BigInt(v.value);
  case 'string':case 'boolean':return v.value;
  case 'bytes':return new Uint8Array(Buffer.from(v.hex,'hex'));
  case 'array':return v.items.map(decodeInitialValue);
  case 'struct':return Object.fromEntries(Object.entries(v.fields).map(([k,x])=>[k,decodeInitialValue(x)]));
  default:throw Error('Unsupported initialization type');
 }
}
export function decodeInitialization(e){
 validateEnvironmentInitialization(e);
 return {args:e.constructorArgs.map(decodeInitialValue),privateState:typeof e.initialPrivateState==='string'?{}:decodeInitialValue(e.initialPrivateState)};
}
