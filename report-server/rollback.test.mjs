import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {validateScenario} from './scenario.mjs';
import {executeScenarioV2,validateScenarioEvidence} from './scenario-v2.mjs';
import {compareExecution} from './execution-comparison.mjs';
import {normalizeObservation} from './rejection-policy.mjs';
const p={input:[],output:[],public_transcript:[],private_transcript_outputs:[]};
const evidence=()=>({private:{before:{attempts:'3'},after:{attempts:'3'}},rollback:{restored:true,attemptedLedger:{steps:'4'},attemptedPrivate:{attempts:'4'}}});
const ledger={before:{steps:'3'},after:{steps:'3'}};
test('expected rejection retains rollback evidence; altered and missing evidence never match',()=>{
 const ref={outcome:'error',stage:'execute',errorCode:'NIGHTPORT_TEST',ledger,scenarioState:evidence()};
 const observation={...ref,errorType:'CircuitExecutionException'};
 assert.deepEqual(normalizeObservation(observation),observation);
 assert.equal(compareExecution(ref,observation).status,'MATCH');
 for(const modify of [o=>delete o.scenarioState,o=>o.scenarioState.private.after.attempts='4',o=>o.scenarioState.rollback.attemptedLedger.steps='3',o=>o.ledger.after.steps='4',o=>o.errorCode='NIGHTPORT_OTHER']){
  const o=structuredClone(observation);modify(o);assert.equal(compareExecution(ref,o).status,'MISMATCH');
 }
 assert.throws(()=>normalizeObservation({...observation,scenarioState:{...evidence(),extra:1}}));
});
test('success requires matching private observations as well as proofData',()=>{
 const r={outcome:'success',proofData:p,ledger,scenarioState:{private:evidence().private,rollback:null}};
 assert.equal(compareExecution(r,r).status,'MATCH');
 const a=structuredClone(r);a.scenarioState.private.after.attempts='4';assert.equal(compareExecution(r,a).status,'MISMATCH');
});
test('v2 schema requires explicit private fields/expectations; v1 still forbids rejection',()=>{
 const m={scenario:{mode:'sequential-v2',fields:['steps'],privateFields:['attempts']},executionComparison:{mode:'proof-data-v1'},cases:[{expect:{outcome:'reject',stage:'execute',code:'NIGHTPORT_TEST'},witnesses:{},ledgerAfter:{steps:'3'},privateAfter:{attempts:'3'}}]};
 validateScenario(m);
 for(const mutate of [m=>delete m.cases[0].privateAfter,m=>m.scenario.privateFields=['__proto__'],m=>m.scenario.privateFields.push('attempts'),m=>m.scenario.mode='sequential-v1']){const n=structuredClone(m);mutate(n);assert.throws(()=>validateScenario(n));}
});
test('PC scenario rolls back mutation and continues; unexpected errors stop',async()=>{
 const createCircuitContext=(_a,_b,state,privateState)=>({currentQueryContext:{state},currentPrivateState:privateState});
 let active,lastPrivate,calls=0;
 const rt={createCircuitContext,queryLedgerState(c){c.currentQueryContext={state:{steps:c.currentQueryContext.state.steps+1n}};}};
 const contract={impureCircuits:{go(ctx){calls++;const c={...ctx};rt.queryLedgerState(c);c.currentPrivateState.attempts=String(Number(c.currentPrivateState.attempts??0)+1);lastPrivate=c.currentPrivateState;
   if(active.expect.outcome==='reject'){const e=Error('failed assert: '+active.expect.code);e.name='CompactError';throw e;}
   return {context:c,proofData:p};}}};
 const row=(id,n,reject=false)=>({id,circuit:'go',args:[],witnesses:{},expect:reject?{outcome:'reject',stage:'execute',code:'NIGHTPORT_TEST'}:{outcome:'prove'},ledgerAfter:{steps:String(n)},privateAfter:{attempts:String(n)}});
 const m={scenario:{fields:['steps'],privateFields:['attempts']},environment:{},cases:[row('one',1),row('bad',1,true),row('retry',2)]};
 const args={m,rt,contract,ledger:s=>s,ctx:createCircuitContext(null,null,{steps:0n},{}),decode:x=>x,normalizeProofData:x=>x,activate:s=>{active=s;lastPrivate=undefined;},privateState:()=>lastPrivate};
 const result=await executeScenarioV2(args);
 assert.equal(calls,3);assert.deepEqual(result.steps[1].ledger,{before:{steps:'1'},after:{steps:'1'}});
 assert.equal(result.steps[1].scenarioState.rollback.attemptedPrivate.attempts,'2');
 assert.equal(result.steps[2].scenarioState.private.after.attempts,'2');
 contract.impureCircuits.go=()=>{throw Error('unexpected');};
 await assert.rejects(executeScenarioV2({...args,ctx:createCircuitContext(null,null,{steps:0n},{})}),/unexpected/);
});
test('Android JS adapter retains native checkpoint and deep-copies in-place private mutations',async()=>{
 const source=await fs.readFile(new URL('../app/src/main/assets/nightport/scenario-v2.js',import.meta.url),'utf8');
 const c=vm.createContext({});
 vm.runInContext(`
 var handles=new Map(),next=0,retained=null,capture=null,tree=['object',[]];
 var __compactRuntime={queryLedgerState(ctx){const h=ctx.currentQueryContext._rustHandle;handles.get(h).steps++;}};
 globalThis.__native_stateClone=s=>{const h=++next;handles.set(h,{...handles.get(Number(s))});return String(h);};
 globalThis.__native_stateFree=s=>{if(!handles.delete(Number(s)))throw Error('double free');};
 function ledger(s){return handles.get(s._rustHandle);}
 class Base {
  constructor(w){this.witnesses={...w};this.impureCircuits={go:(ctx,fail)=>{
    const copy={...ctx};__compactRuntime.queryLedgerState(copy);
    const r=this.witnesses.nextCounter({privateState:copy.currentPrivateState});copy.currentPrivateState=r[0];
    if(fail)throw Error('failed assert: NIGHTPORT_TEST');
    return {context:copy,proofData:{}};
  }};}
  initialState(){const h=++next;handles.set(h,{steps:0n});return {currentContractState:{_rustHandle:h,_data:{_rustHandle:h}},currentPrivateState:{}};}
 }
 var Contract=Base;
 ${source}
 function step(fail){
  const Wrapped=__nightportScenarioV2(Base,ledger,__compactRuntime,{fields:['steps'],privateFields:['attempts']},'go',retained,tree);
  const obj=new Wrapped({nextCounter(c){c.privateState.attempts=String(Number(c.privateState.attempts||0)+1);return [c.privateState,BigInt(c.privateState.attempts)];},
   __nightport_capture(c){const d=c.privateState;capture=d;const old=retained;retained=Number(__native_stateClone(String(d.handle)));tree=d.privateTree;if(old!==null)__native_stateFree(String(old));}});
  const init=obj.initialState(),h=init.currentContractState._rustHandle;
  try{obj.impureCircuits.go({currentQueryContext:{_rustHandle:h,state:init.currentContractState._data},currentPrivateState:init.currentPrivateState},fail);}catch(e){if(!fail)throw e;}
  __native_stateFree(String(h));return JSON.stringify(capture);
 }
 `,c);
 const one=JSON.parse(vm.runInContext('step(false)',c));assert.equal(one.ledger.after.steps,'1');
 const failed=JSON.parse(vm.runInContext('step(true)',c));assert.deepEqual(failed.ledger,{before:{steps:'1'},after:{steps:'1'}});
 assert.equal(failed.scenarioState.rollback.attemptedLedger.steps,'2');assert.equal(failed.scenarioState.rollback.attemptedPrivate.attempts,'2');
 validateScenarioEvidence(failed.scenarioState,failed.ledger);
 const again=JSON.parse(vm.runInContext('step(false)',c));assert.equal(again.ledger.after.steps,'2');assert.equal(again.scenarioState.private.after.attempts,'2');
 assert.equal(vm.runInContext('handles.size',c),1,'only committed native handle remains');
});
