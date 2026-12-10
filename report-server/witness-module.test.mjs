import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {moduleProgram,loadWitnessModule} from './witness-module.mjs';
import {validateWitness,applyWitness} from './witness-policy.mjs';
import {witnessSupport,validateCompilerWitnesses} from './compiler-types.mjs';
import {packProject} from './project-cli.mjs';
import {createSuiteSession} from './suite-server.mjs';

const spec={kind:'module',export:'nextCounter'};
const source=await fs.readFile(new URL('./examples/witness-module/counter.mjs',import.meta.url),'utf8');
function context(code=source){const c=vm.createContext({Uint8Array});new vm.Script(moduleProgram(code)).runInContext(c);return c;}
test('portable witness consumes actual arguments and returns the next private state',()=>{
 const c=context();let state={};
 for(const [delta,wanted] of [[1n,1n],[5n,6n],[2n,8n]]){
  const [next,result]=c.__nightportInvokeModuleWitness('nextCounter',{privateState:state},[delta]);
  assert.equal(result,wanted);assert.equal(next.privateCounter,String(wanted));state=next;
 }
});
test('closure state resets; only explicitly returned private state persists',()=>{
 const c=context('let hidden=0; export const witnesses={f:ctx=>[ctx.privateState,BigInt(++hidden)]};');
 for(let i=0;i<3;i++)assert.equal(c.__nightportInvokeModuleWitness('f',{privateState:{}},[])[1],1n);
});
test('typed arguments/results retain leading zeros, structure and BigInt precision',()=>{
 const c=context('export const witnesses={f:(ctx,bytes,n,flags)=>[{seen:n}, {bytes,n,flags}]};');
 const [state,result]=c.__nightportInvokeModuleWitness('f',{privateState:{}},[new Uint8Array([0,1,255]),18446744073709551615n,[true,false]]);
 assert.deepEqual([...result.bytes],[0,1,255]);assert.equal(state.seen,18446744073709551615n);assert.deepEqual([...result.flags],[true,false]);
});
test('malformed exports, async code, host APIs and missing module files fail clearly',async()=>{
 for(const bad of ['export default {};','export const witnesses={}; import x from "x";','export const witnesses={f:async()=>[]};','export const witnesses={f:()=>[{},Date.now()]};','export const witnesses={f:()=>[{},Math.random()]};','export const witnesses={f:()=>require("fs")};'])assert.throws(()=>moduleProgram(bad));
 assert.throws(()=>context('export const witnesses={f:()=>({})};').__nightportInvokeModuleWitness('f',{privateState:{}},[]),/STATE_AND_VALUE/);
 assert.throws(()=>context().__nightportInvokeModuleWitness('absent',{privateState:{}},[]),/MISSING_MODULE_EXPORT/);
 assert.throws(()=>context('export const witnesses={f:()=>[{bad:()=>1},0n]};').__nightportInvokeModuleWitness('f',{privateState:{}},[]),/PRIVATE_STATE/);
 await assert.rejects(loadWitnessModule({cases:[{witnesses:{nextCounter:spec}}]},'/tmp/config.json'),/requires config.witnessModule/);
});
test('module selectors cannot inject source or reserved callbacks',()=>{
 validateWitness(spec);
 for(const bad of [{kind:'module',export:'constructor'},{kind:'module',export:'__nightport_crypto'},{kind:'module',export:'x);evil()'},{...spec,code:'anything'}])assert.throws(()=>validateWitness(bad));
 assert.throws(()=>applyWitness(spec,{}),/dispatcher/);
});
test('compiler allows argument-taking witnesses only through a module',()=>{
 const w={name:'nextCounter',arguments:[{name:'delta',type:{'type-name':'Uint',maxval:255}}],'result type':{'type-name':'Uint',maxval:255}};
 assert.deepEqual(witnessSupport(w).kinds,['module']);
 validateCompilerWitnesses({witnesses:[w]},{witnesses:{nextCounter:spec}});
 assert.throws(()=>validateCompilerWitnesses({witnesses:[w]},{witnesses:{nextCounter:{kind:'uint8',value:'1'}}}));
});
test('ordinary CLI resolves module path relative to tests and embeds immutable source bytes',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport module '));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const managed=path.join(root,'managed'),tests=path.join(root,'tests','mobile.json'),out=path.join(root,'bundle');
 for(const d of ['compiler','contract','keys','zkir'])await fs.mkdir(path.join(managed,d),{recursive:true});
 await fs.mkdir(path.dirname(tests));
 const w={name:'nextCounter',arguments:[{name:'delta',type:{'type-name':'Uint',maxval:255}}],'result type':{'type-name':'Uint',maxval:255}};
 await fs.writeFile(path.join(managed,'compiler/contract-info.json'),JSON.stringify({'compiler-version':'0.31.0','runtime-version':'0.16.0',circuits:[{name:'advance',arguments:[],pure:false,proof:true}],witnesses:[w],contracts:[]}));
 await fs.writeFile(path.join(managed,'contract/index.js'),"import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nexport class Contract {}\n");
 for(const f of ['keys/advance.prover','keys/advance.verifier','zkir/advance.bzkir'])await fs.writeFile(path.join(managed,f),'fake-test-artifact');
 await fs.writeFile(path.join(root,'tests','witness.mjs'),source);
 const c={schema:1,name:'module-demo',witnessModule:'./witness.mjs',cases:[{id:'one',circuit:'advance',args:[],witnesses:{nextCounter:spec},expect:{outcome:'prove'}}]};
 await fs.writeFile(tests,JSON.stringify(c));await packProject({managed,tests,out});
 const m=JSON.parse(await fs.readFile(path.join(out,'manifest.json'),'utf8'));
 assert.equal(m.witnessModule.format,'portable-js-v1');assert.equal(m.witnessModule.sha256.length,64);
 const packed=await fs.readFile(path.join(out,m.contract.js),'utf8');assert.match(packed,/__nightportInvokeModuleWitness/);
 await fs.writeFile(path.join(root,'tests','witness.mjs'),'changed later');assert.equal(await fs.readFile(path.join(out,m.contract.js),'utf8'),packed);
 // Parent/child bundle indexes must both retain module provenance metadata.
 const suite=await createSuiteSession({manifestPath:path.join(out,'manifest.json'),executable:'unused',reportsDir:path.join(root,'reports'),ttlMs:60000,reference:async()=>({outcome:'success',proofData:{input:{},output:{},public_transcript:[],private_transcript_outputs:[]}}),log(){}});
 t.after(()=>suite.waitForWork?.());
 assert.equal(suite.bundleHash.length,64);
});
