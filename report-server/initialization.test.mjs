import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {initializationEnvironment,decodeInitialization,validateConstructorArity,constructorArity} from './initialization.mjs';
import {argumentExpressions} from './typed-inputs.mjs';
import {packProject,inspectManaged,initTests} from './project-cli.mjs';
import {executeReference} from './reference-worker.mjs';

const settings={constructorArgs:[{kind:'bytes',hex:'0001feff'},{kind:'uint64',value:'5'}],privateState:{kind:'struct',fields:{n:{kind:'uint64',value:'18446744073709551615'},ready:{kind:'boolean',value:true},salt:{kind:'bytes',hex:'0001feff'},nested:{kind:'array',items:[{kind:'string',value:'안녕 🌙'}]}}}};
test('typed initialization preserves precision and returns fresh nested objects',()=>{
 const e=initializationEnvironment(settings),a=decodeInitialization(e),b=decodeInitialization(e);
 assert.equal(a.privateState.n,18446744073709551615n);assert.deepEqual([...a.args[0]],[0,1,254,255]);
 a.privateState.salt[0]=99;a.privateState.nested.push('changed');a.args[0][0]=99;
 assert.equal(b.privateState.salt[0],0);assert.deepEqual(b.privateState.nested,['안녕 🌙']);assert.equal(b.args[0][0],0);
 assert.deepEqual(decodeInitialization(initializationEnvironment()),{args:[],privateState:{}});
});
test('raw code, malformed types, constructor arity and limits fail closed',()=>{
 for(const bad of [{privateState:'{}'},{privateState:'new Object()'},{privateState:{kind:'string',value:'x'}},{constructorArgs:['1n']},{constructorArgs:Array(17).fill({kind:'boolean',value:true})},{other:true}])assert.throws(()=>initializationEnvironment(bad));
 const src='class Contract { initialState(...args_0) { if (args_0.length !== 3) throw Error(); } }';
 assert.equal(constructorArity(src),2);validateConstructorArity(src,[{},{}]);assert.throws(()=>validateConstructorArity(src,[]),/expects 2/);
 assert.throws(()=>validateConstructorArity('unrecognized',[{}]),/Unsupported constructor/);
});
test('Android initializer wrapper passes typed values and allocates fresh state per call',async()=>{
 const kotlin=await fs.readFile(new URL('../app/src/main/java/com/kuiralabs/starter/counter/NightPortInitialization.kt',import.meta.url),'utf8');
 const e=initializationEnvironment(settings),args=argumentExpressions({args:e.constructorArgs,witnesses:{}}).join(','),state=argumentExpressions({args:[e.initialPrivateState],witnesses:{}})[0];
 const wrapper=kotlin.split('"""')[1].replace('$state',()=>state).replace('$args',()=>args);
 const ctx=vm.createContext({});
 vm.runInContext('var Contract=class{initialState(c,...a){return {state:c.initialPrivateState,args:a};}};',ctx);
 vm.runInContext(wrapper,ctx);
 vm.runInContext('var contract=new Contract();var a=contract.initialState({initialPrivateState:{}});a.state.salt[0]=99;var b=contract.initialState({initialPrivateState:{}});',ctx);
 assert.equal(ctx.b.state.n,18446744073709551615n);assert.equal(ctx.b.state.salt[0],0);assert.equal(ctx.b.args[1],5n);
 assert.equal(vm.runInContext('b.state.salt instanceof Uint8Array && b.args[0] instanceof Uint8Array',ctx),true);
});
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport initialization '));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const managed=path.join(root,'managed');for(const d of ['contract','compiler','keys','zkir'])await fs.mkdir(path.join(managed,d),{recursive:true});
 await fs.writeFile(path.join(managed,'compiler/contract-info.json'),JSON.stringify({'compiler-version':'0.31.0','runtime-version':'0.16.0',circuits:[{name:'read',pure:false,proof:true,arguments:[]}],witnesses:[],contracts:[]}));
 await fs.writeFile(path.join(managed,'contract/index.js'),`import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';
__compactRuntime.checkRuntimeVersion('0.16.0');
export class Contract {
 constructor(){this.impureCircuits={read:ctx=>({result:ctx.currentPrivateState.n,context:ctx,proofData:{input:[],output:[],publicTranscript:[],privateTranscriptOutputs:[]}})};}
 initialState(...args_0) {
  if(args_0.length !== 3)throw Error('arity');
  const [ctx,owner,limit]=args_0;
  return {currentPrivateState:ctx.initialPrivateState,currentContractState:{owner,limit}};
 }
}
export function ledger(state){return state;}
`);
 for(const f of ['keys/read.prover','keys/read.verifier','zkir/read.bzkir'])await fs.writeFile(path.join(managed,f),'test-only-not-a-proof');
 return {root,managed,tests:path.join(root,'tests.json'),out:path.join(root,'bundle')};
}
test('inspect/init expose constructor count and packing retains typed initialization',async t=>{
 const f=await fixture(t);assert.equal((await inspectManaged(f.managed)).constructorArgCount,2);
 await initTests({...f,name:'init-demo'});let c=JSON.parse(await fs.readFile(f.tests,'utf8'));
 assert.equal(c.initialization.constructorArgs.length,2);assert.equal(c.initialization.constructorArgs[0].kind,'TODO');
 await assert.rejects(packProject(f));
 c.initialization=settings;c.cases[0].expect={outcome:'prove',result:{kind:'uint',value:'18446744073709551615'},ledger:{owner:{kind:'bytes',hex:'0001feff'},limit:{kind:'uint',value:'5'}}};
 await fs.writeFile(f.tests,JSON.stringify(c));await packProject(f);
 const m=JSON.parse(await fs.readFile(path.join(f.out,'manifest.json'),'utf8'));
 assert.deepEqual(m.environment.constructorArgs,settings.constructorArgs);
 assert.deepEqual(m.environment.initialPrivateState,settings.privateState);
 // Execution-only test runtime: no cryptographic proof is generated by this mock.
 const rt={checkRuntimeVersion(){},createConstructorContext:initialPrivateState=>({initialPrivateState}),createCircuitContext:(_address,_key,state,privateState)=>({currentQueryContext:{state},currentPrivateState:privateState})};
 const r=await executeReference(f.out,rt);
 assert.equal(r.assertionObservations.result.value,'18446744073709551615');
 assert.equal(r.assertionObservations.ledger.owner.hex,'0001feff');assert.equal(r.assertionObservations.ledger.limit.value,'5');
});
