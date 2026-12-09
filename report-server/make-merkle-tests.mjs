import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as runtime from '@midnight-ntwrk/compact-runtime';
import {asScript} from './pack-compiled.mjs';

// Generate deterministic test data, not production witnesses. root() is TS-only.
try {
  const [managed,output]=process.argv.slice(2);
  if(!managed||!output)throw Error('Usage: node make-merkle-tests.mjs <managed> <tests.json>');
  runtime.checkRuntimeVersion('0.16.0');
  const ctx=vm.createContext({__compactRuntime:runtime,Uint8Array,ArrayBuffer});
  const source=asScript(await fs.readFile(path.join(managed,'contract/index.js'),'utf8'));
  new vm.Script('Date.now=()=>1788000600000; Math.random=()=>{throw Error("Randomness forbidden")};\n'+source+'\n;globalThis.C=Contract;globalThis.L=ledger;').runInContext(ctx,{timeout:10000});
  const contract=new ctx.C({});
  const init=await contract.initialState(runtime.createConstructorContext({},'00'.repeat(32)));
  let state=init.currentContractState,privateState=init.currentPrivateState;
  const roots=[ctx.L(state.data).tree.root().field.toString()];
  const leaves=['11'.repeat(32),'22'.repeat(32)];
  for(const leaf of leaves){
    const call=runtime.createCircuitContext('22'.repeat(32),'00'.repeat(32),state,privateState,undefined,undefined,1788000600);
    const result=await contract.impureCircuits.insert(call,new Uint8Array(Buffer.from(leaf,'hex')));
    state=result.context.currentQueryContext.state;privateState=result.context.currentPrivateState;
    roots.push(ctx.L(state).tree.root().field.toString());
  }
  assert.equal(new Set(roots).size,3,'Each insertion must change the root');
  const digest=value=>({kind:'struct',fields:{field:{kind:'field',value}}});
  const rows=[['empty-root','checkRoot',[digest(roots[0])]],['insert-first','insert',[{kind:'bytes',hex:leaves[0]}]],['first-root','checkRoot',[digest(roots[1])]],['insert-second','insert',[{kind:'bytes',hex:leaves[1]}]],['second-root','checkRoot',[digest(roots[2])]]];
  const config={schema:1,name:'merkle-insert',blockTimeSecs:1788000600,scenario:{mode:'sequential-v1',fields:['steps']},cases:rows.map(([id,circuit,args],i)=>({id,circuit,args,witnesses:{},expect:{outcome:'prove'},ledgerAfter:{steps:String(i+1)}}))};
  await fs.writeFile(output,JSON.stringify(config,null,2));
  console.log('Generated Merkle tests: empty root / two inserts / two updated roots.');
}catch(e){console.error(e.stack??e.message);process.exitCode=1;}
