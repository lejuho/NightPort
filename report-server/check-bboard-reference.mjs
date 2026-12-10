import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import * as runtime from '@midnight-ntwrk/compact-runtime';
import {executeReference,normalizeProofData} from './reference-worker.mjs';
import {canonical} from './execution-comparison.mjs';

export async function checkBboardReference(bundle) {
  const m=JSON.parse(await fs.readFile(path.join(bundle,'manifest.json'),'utf8'));
  assert.equal(m.contract.name,'external-bboard');
  assert.deepEqual(m.cases.map(c=>[c.id,c.circuit]),[['post','post'],['take-down','takeDown']]);
  assert.deepEqual(m.scenario,{mode:'sequential-v1',fields:['sequence']});
  const result=await executeReference(bundle,runtime);
  assert.equal(canonical(result),canonical(await executeReference(bundle,runtime)));
  // Check BBoard semantics using the actual upstream generated JS, not a replica.
  const e=m.environment;
  const rt={...runtime,createCircuitContext:(...a)=>{a[6]=e.blockTimeSecs;return runtime.createCircuitContext(...a);}};
  const sandbox=vm.createContext({__compactRuntime:rt,Uint8Array,ArrayBuffer});
  const source=await fs.readFile(path.join(bundle,m.contract.js),'utf8');
  new vm.Script(source+'\n;globalThis.api={Contract,ledger,State,pureCircuits};').runInContext(sandbox,{timeout:10000});
  const {Contract,ledger,State,pureCircuits}=sandbox.api;
  const text=m.cases[0].args[0].value;
  assert.equal(typeof text,'string');assert.notEqual(text.length,0);
  const spec=m.cases[0].witnesses.localSecretKey;
  assert.equal(spec.kind,'typed');assert.equal(spec.value.kind,'bytes');
  assert.deepEqual(m.cases[1].witnesses.localSecretKey,spec);
  const key=Uint8Array.from(Buffer.from(spec.value.hex,'hex'));
  const contract=new Contract({localSecretKey:ctx=>[ctx.privateState,key]});
  const init=contract.initialState(runtime.createConstructorContext({},e.coinPublicKeyHex));
  let ctx=rt.createCircuitContext(e.contractAddress,e.coinPublicKeyHex,init.currentContractState,init.currentPrivateState);
  let view=ledger(ctx.currentQueryContext.state);
  assert.equal(view.state,State.VACANT);assert.equal(view.message.is_some,false);assert.equal(view.sequence,1n);
  const post=contract.impureCircuits.post(ctx,text);
  view=ledger(post.context.currentQueryContext.state);
  assert.equal(view.state,State.OCCUPIED);assert.equal(view.message.is_some,true);assert.equal(view.message.value,text);assert.equal(view.sequence,1n);
  const owner=Array.from(view.owner);
  assert.deepEqual(owner,Array.from(pureCircuits.publicKey(key,runtime.convertFieldToBytes(32,1n,'BBoard test'))));
  assert.equal(canonical(normalizeProofData(post.proofData)),canonical(result.steps[0].proofData));
  ctx=rt.createCircuitContext(e.contractAddress,e.coinPublicKeyHex,post.context.currentQueryContext.state,post.context.currentPrivateState);
  const taken=contract.impureCircuits.takeDown(ctx);
  view=ledger(taken.context.currentQueryContext.state);
  assert.equal(taken.result,text);assert.equal(view.state,State.VACANT);assert.equal(view.message.is_some,false);assert.equal(view.sequence,2n);
  assert.equal(canonical(normalizeProofData(taken.proofData)),canonical(result.steps[1].proofData));
  return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{if(!process.argv[2])throw Error('Usage: node check-bboard-reference.mjs <bundle>');await checkBboardReference(path.resolve(process.argv[2]));console.log('PASS PC BBoard: vacant -> post -> occupied -> takeDown -> vacant; exact returned message, owner and sequence checked. Mobile proof NOT RUN.');}
  catch(e){console.error(e.stack??e.message);process.exitCode=1;}
}
