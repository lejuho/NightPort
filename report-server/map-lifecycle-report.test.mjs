import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateMapSummary} from './check-map-lifecycle.mjs';
const cfg=JSON.parse(fs.readFileSync(new URL('./examples/map-lifecycle.tests.json',import.meta.url),'utf8'));
const good=()=>({contract:'map-lifecycle',scenario:cfg.scenario,status:'PASS',cases:cfg.cases.map((c,i)=>({caseId:c.id,circuitId:c.circuit,status:'PASS',independentlyVerified:true,verificationKind:'native-proof-verification',executionComparison:'MATCH',ledger:{before:{steps:String(i)},after:{steps:String(i+1)}}}))});
test('lifecycle report requires update/delete/absence/surviving-entry proofs',()=>{
  assert.equal(validateMapSummary(good()).length,9);
  for(let i=4;i<9;i++)for(const patch of [{independentlyVerified:false},{executionComparison:'MISMATCH'},{status:'NOT_RUN'}]){
    const s=good();Object.assign(s.cases[i],patch);assert.throws(()=>validateMapSummary(s));
  }
});
test('lifecycle rejects truncated, reordered and reset state sequences',()=>{
  const short=good();short.cases.pop();assert.throws(()=>validateMapSummary(short));
  const order=good();[order.cases[6],order.cases[7]]=[order.cases[7],order.cases[6]];assert.throws(()=>validateMapSummary(order));
  const reset=good();reset.cases[8].ledger.before.steps='0';assert.throws(()=>validateMapSummary(reset));
});
