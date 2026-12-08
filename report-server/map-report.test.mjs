import test from 'node:test';
import assert from 'node:assert/strict';
import {validateMapSummary} from './check-map.mjs';
const good=()=>({contract:'map-insert',scenario:{mode:'sequential-v1'},status:'PASS',cases:[['insert-first','putNew'],['read-first','check'],['insert-second','putNew'],['read-both','checkPair']].map(([caseId,circuitId],i)=>({caseId,circuitId,status:'PASS',independentlyVerified:true,verificationKind:'native-proof-verification',executionComparison:'MATCH',ledger:{before:{steps:String(i)},after:{steps:String(i+1)}}}))});
test('Map report requires all proofs and comparisons, including later readback',()=>{
  assert.equal(validateMapSummary(good()).length,4);
  for(const patch of [{independentlyVerified:false},{executionComparison:'MISMATCH'},{status:'NOT_RUN'},{circuitId:'putNew'},{verificationKind:'device-execution-observation'}]){
    const s=good();Object.assign(s.cases[3],patch);assert.throws(()=>validateMapSummary(s));
  }
});
test('Map report rejects reset progress, missing steps and other fixtures',()=>{
  const reset=good();reset.cases[2].ledger.before.steps='0';assert.throws(()=>validateMapSummary(reset));
  const missing=good();missing.cases.pop();assert.throws(()=>validateMapSummary(missing));
  const other=good();other.contract='scenario-counter';assert.throws(()=>validateMapSummary(other));
});
