import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {argumentExpressions} from './typed-inputs.mjs';
import {validateMerkleSummary} from './check-merkle.mjs';
import {MAX_FIELD} from '@midnight-ntwrk/compact-runtime';
test('Field bounds match pinned runtime and retain precision inside digest',()=>{
  const value=MAX_FIELD.toString();
  const [js]=argumentExpressions({args:[{kind:'struct',fields:{field:{kind:'field',value}}}],witnesses:{}});
  assert.equal(vm.runInNewContext(js).field,MAX_FIELD);
  assert.throws(()=>argumentExpressions({args:[{kind:'field',value:(MAX_FIELD+1n).toString()}],witnesses:{}}));
});
test('Field accepts only canonical bounded decimal strings',()=>{
  for(const value of ['-1','01','',42,'1e5','1.0',' '+MAX_FIELD,(MAX_FIELD+1n).toString()])
    assert.throws(()=>argumentExpressions({args:[{kind:'field',value}],witnesses:{}}));
  for(const value of ['0','18446744073709551616',MAX_FIELD.toString()])
    assert.equal(vm.runInNewContext(argumentExpressions({args:[{kind:'field',value}],witnesses:{}})[0]),BigInt(value));
});
const expected=[['empty-root','checkRoot'],['insert-first','insert'],['first-root','checkRoot'],['insert-second','insert'],['second-root','checkRoot']];
function report(){return {contract:'merkle-insert',scenario:{mode:'sequential-v1'},status:'PASS',cases:expected.map(([caseId,circuitId],i)=>({caseId,circuitId,status:'PASS',independentlyVerified:true,verificationKind:'native-proof-verification',executionComparison:'MATCH',ledger:{before:{steps:String(i)},after:{steps:String(i+1)}}}))};}
test('Merkle checker accepts five verified sequential steps',()=>assert.equal(validateMerkleSummary(report()).length,5));
for(const key of ['independentlyVerified','executionComparison','circuitId'])test('Merkle checker rejects changed '+key,()=>{
  const s=report();s.cases[2][key]=key==='independentlyVerified'?false:'wrong';assert.throws(()=>validateMerkleSummary(s));
});
test('Merkle checker rejects reset state and incomplete report',()=>{
 const s=report();s.cases[2].ledger.before.steps='0';assert.throws(()=>validateMerkleSummary(s));
 const r=report();r.cases.pop();assert.throws(()=>validateMerkleSummary(r));
});
