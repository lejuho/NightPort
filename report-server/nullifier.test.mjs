import test from 'node:test';
import assert from 'node:assert/strict';
import {makeNullifierTests,noteVectors,nullifier,commitment,EXPECTED} from './nullifier-vectors.mjs';
import {rootOfPath} from './membership-vectors.mjs';
import {validateInputs} from './typed-inputs.mjs';
import {validateScenario} from './scenario.mjs';
import {checkNullifier} from './check-nullifier.mjs';
test('official runtime derives deterministic domain-separated commitments and nullifiers',()=>{
 const a=noteVectors(),b=noteVectors();assert.deepEqual(a,b);
 assert.deepEqual(nullifier(a.secretA),a.na);assert.deepEqual(commitment(a.secretA),a.ca);
 assert.notDeepEqual(a.ca,a.na);assert.notDeepEqual(a.na,a.nb);assert.notDeepEqual(a.forged,a.na);
 assert.notDeepEqual(commitment(a.wrongSecret),a.cb);
 assert.deepEqual(rootOfPath(a.pa),a.root);assert.deepEqual(rootOfPath(a.pb),a.root);
});
test('nine cases use runner-supported typed witnesses and explicit rollback expectations',()=>{
 const config=makeNullifierTests();validateScenario({...config,executionComparison:{mode:'proof-data-v1'}});
 config.cases.forEach(validateInputs);assert.equal(config.cases.length,9);
 assert.equal(config.cases.filter(c=>c.expect.outcome==='prove').length,6);
 const [,,first,replay,forged,bad,,next]=config.cases;
 assert.deepEqual(first.args[1],replay.args[1]);assert.notDeepEqual(first.args[1],forged.args[1]);
 assert.deepEqual(bad.args[1],next.args[1]);assert.notDeepEqual(bad.witnesses.noteSecret,next.witnesses.noteSecret);
 for(const c of [replay,forged,bad])assert.deepEqual(c.ledgerAfter,{steps:'3',consumed:'1'});
});
function summary(){return {contract:'nullifier-once',status:'PASS',cases:EXPECTED.map(([caseId,circuitId,b,a,c0,c1,code],i)=>({
 caseId,circuitId,status:'PASS',executionComparison:'MATCH',independentlyVerified:!code,
 verificationKind:code?'device-execution-observation':'native-proof-verification',code,
 reason:code?'EXPECTED_REJECTION_MATCHED':null,
 ledger:{before:{steps:String(b),consumed:String(c0)},after:{steps:String(a),consumed:String(c1)}},
 scenarioState:{private:{before:{attempts:i===0?null:String(b)},after:{attempts:String(a)}},rollback:code?{restored:true,attemptedLedger:{steps:'4',consumed:i===3?'1':'2'},attemptedPrivate:{attempts:'4'}}:null}
}))};}
test('report checker requires six proofs, three correctly classified rejections, and restored attempted writes',()=>{
 assert.equal(checkNullifier(summary()).length,9);
 for(const mutate of [s=>s.cases.pop(),s=>s.cases[4].code='NIGHTPORT_NULLIFIER_USED',s=>s.cases[5].ledger.after.consumed='2',s=>s.cases[3].independentlyVerified=true,s=>s.cases[4].scenarioState.rollback.attemptedLedger.consumed='1',s=>s.cases[7].executionComparison='MISMATCH',s=>s.cases[8].ledger.after.consumed='3']){const s=summary();mutate(s);assert.throws(()=>checkNullifier(s));}
});
