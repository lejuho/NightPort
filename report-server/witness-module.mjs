import {DRAFT_MARKER} from './witness-scaffold.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Script} from 'node:vm';
import {createHash} from 'node:crypto';

// Portable source adapter, not a security sandbox. Compile without executing code.
export function moduleProgram(source) {
  if(typeof source!=='string'||Buffer.byteLength(source)>65536)throw Error('Witness module exceeds 64 KiB');
  if(source.includes(DRAFT_MARKER))throw Error('Implement generated witness bodies before packing: '+DRAFT_MARKER);
  source=source.replace(/^\uFEFF/,'');
  const declaration=/\bexport\s+const\s+witnesses\s*=/g;
  if((source.match(declaration)??[]).length!==1)throw Error('Witness module must export const witnesses exactly once');
  const body=source.replace(declaration,'const witnesses =');
  // Conservative checks also apply inside comments/strings. No dependency resolver.
  if(/\b(?:import|export|async|await)\b/.test(body))throw Error('Witness module must be synchronous and import-free');
  if(/\b(?:process|require|globalThis|global|fetch|XMLHttpRequest|WebSocket|Date|performance|crypto|WebAssembly|eval|Function|Promise|setTimeout|setInterval)\b/.test(body)||/\bMath\s*(?:\.\s*random|\[)/.test(body))throw Error('Unsupported host or nondeterministic API in witness module');
  const program=`
;(function(){
 'use strict';
 const safeName=n=>typeof n==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(n)&&!['__proto__','constructor','prototype'].includes(n)&&!n.startsWith('__nightport_');
 function create(){
  const Date=undefined,performance=undefined,crypto=undefined,fetch=undefined,process=undefined,require=undefined,global=undefined,globalThis=undefined,Promise=undefined;
  const Math=Object.freeze(Object.fromEntries(Object.getOwnPropertyNames(globalMath).map(k=>[k,k==='random'?()=>{throw Error('MODULE_RANDOM_UNSUPPORTED')}:globalMath[k]])));
  ${body}
  if(!witnesses||typeof witnesses!=='object'||Array.isArray(witnesses)||Object.keys(witnesses).length>16||Object.keys(witnesses).some(k=>!safeName(k)||typeof witnesses[k]!=='function'))throw Error('INVALID_MODULE_EXPORTS');
  return witnesses;
 }
 const globalMath=Math;
 function validatePrivate(value){
  let nodes=0;const ancestors=new Set();
  function visit(v,d){
   if(d>16||++nodes>4096)throw Error('MODULE_PRIVATE_STATE_LIMIT');
   if(v===null||typeof v==='boolean'||typeof v==='bigint')return;
   if(typeof v==='number'&&Number.isSafeInteger(v))return;
   if(typeof v==='string'&&v.length<=16384)return;
   if(v instanceof Uint8Array&&v.length<=4096)return;
   if(!v||typeof v!=='object'||ancestors.has(v))throw Error('INVALID_MODULE_PRIVATE_STATE');
   ancestors.add(v);
   if(Array.isArray(v)){if(v.length>256)throw Error('MODULE_PRIVATE_STATE_LIMIT');for(const x of v)visit(x,d+1);}
   else {
    const keys=Object.keys(v);
    if(Object.prototype.toString.call(v)!=='[object Object]'||keys.length>64||keys.some(k=>!safeName(k)||k==='__wbg_ptr'))throw Error('INVALID_MODULE_PRIVATE_STATE');
    for(const k of keys)visit(v[k],d+1);
   }
   ancestors.delete(v);
  }
  visit(value,0);
 }
 globalThis.__nightportInvokeModuleWitness=function(name,ctx,args){
  if(!safeName(name)||!Array.isArray(args)||args.length>16)throw Error('INVALID_MODULE_CALL');
  // Recreate closures for every invocation. Persistent state belongs in privateState.
  const functions=create();
  if(!Object.prototype.hasOwnProperty.call(functions,name))throw Error('MISSING_MODULE_EXPORT: '+name);
  const result=functions[name](ctx,...args);
  if(!Array.isArray(result)||result.length!==2)throw Error('MODULE_WITNESS_MUST_RETURN_STATE_AND_VALUE');
  validatePrivate(result[0]);
  return result;
 };
})();
`;
  new Script(program,{filename:'nightport-witness-module.js'});
  return program;
}
export async function loadWitnessModule(config,configFile){
 const required=config.cases.some(c=>Object.values(c.witnesses??{}).some(w=>w.kind==='module'));
 if(config.witnessModule===undefined){if(required)throw Error('Module witness requires config.witnessModule');return null;}
 if(!required)throw Error('witnessModule specified but no case uses a module witness');
 if(typeof config.witnessModule!=='string'||!config.witnessModule.trim())throw Error('witnessModule must be a file path');
 const file=await fs.realpath(path.resolve(path.dirname(configFile),config.witnessModule));
 const stat=await fs.stat(file);if(!stat.isFile()||stat.size>65536)throw Error('Witness module exceeds 64 KiB');
 const source=await fs.readFile(file,'utf8');
 return {program:moduleProgram(source),sha256:createHash('sha256').update(source).digest('hex')};
}
