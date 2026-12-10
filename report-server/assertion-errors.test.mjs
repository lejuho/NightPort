import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {CompactError} from '@midnight-ntwrk/compact-runtime';
import {assertionErrorProgram,validateAssertionErrors} from './assertion-errors.mjs';
import {validateBboardExternal} from './check-bboard-external.mjs';
const rule={circuit:'takeDown',message:'not the owner',code:'NIGHTPORT_BBOARD_NOT_OWNER'};
function contract(fn){const ctx=vm.createContext({__compactRuntime:{CompactError},fn});vm.runInContext('var Contract=class {constructor(){this.impureCircuits={takeDown:fn,post:fn};}};'+assertionErrorProgram([rule],['takeDown','post'])+';globalThis.contract=new Contract();',ctx);return ctx.contract;}
test('exact CompactError mapped; successful result and original error object preserved',()=>{
 const e=new CompactError('failed assert: not the owner');const c=contract(()=>{throw e;});assert.throws(()=>c.impureCircuits.takeDown(),x=>x===e&&x.message==='failed assert: NIGHTPORT_BBOARD_NOT_OWNER');
 const result={proofData:{input:[]}};assert.equal(contract(()=>result).impureCircuits.takeDown(),result);
});
test('wrong class, wrong message, wrong circuit and near matches never accepted',()=>{
 for(const e of [new Error('failed assert: not the owner'),Object.assign(new Error('failed assert: not the owner'),{name:'CompactError'}),new CompactError('failed assert: not the owner extra'),new CompactError('other failure')]){
  const before=e.message;assert.throws(()=>contract(()=>{throw e;}).impureCircuits.takeDown(),x=>x===e&&x.message===before);
 }
 const e=new CompactError('failed assert: not the owner');assert.throws(()=>contract(()=>{throw e;}).impureCircuits.post(),x=>x.message==='failed assert: not the owner');
});
test('async rejection supported; ambiguous and unsafe rules rejected',async()=>{
 await assert.rejects(contract(async()=>{throw new CompactError('failed assert: not the owner');}).impureCircuits.takeDown(),/NIGHTPORT_BBOARD_NOT_OWNER/);
 for(const rules of [[rule,rule],[{...rule,circuit:'absent'}],[{...rule,message:'bad\nmessage'}],[{...rule,code:'other'}],[{...rule,extra:true}]])assert.throws(()=>validateAssertionErrors(rules,['takeDown']));
 assert.equal(assertionErrorProgram(undefined,['takeDown']),'');
});
test('BBoard authorization checker rejects wrong code, lost rollback and missing proof',()=>{
 const s={contract:'external-bboard-auth',status:'PASS',scenario:{mode:'sequential-v2',fields:['sequence'],privateFields:['witnessCalls']},cases:['post','other-take-down','author-take-down'].map((id,i)=>({caseId:id,circuitId:i?'takeDown':'post',status:'PASS',executionComparison:'MATCH',ledger:{before:{sequence:'1'},after:{sequence:i===2?'2':'1'}},scenarioState:{private:{before:{witnessCalls:i===0?'0':'1'},after:{witnessCalls:i===2?'2':'1'}},rollback:i===1?{restored:true,attemptedLedger:{sequence:'1'},attemptedPrivate:{witnessCalls:'2'}}:null},independentlyVerified:i!==1,verificationKind:i===1?'device-execution-observation':'native-proof-verification',assertions:i===1?'NOT_REQUESTED':'PASS',reason:i===1?'EXPECTED_REJECTION_MATCHED':null,code:i===1?'NIGHTPORT_BBOARD_NOT_OWNER':null}))};
 assert.equal(validateBboardExternal(s).length,3);
 for(const mutate of [x=>x.cases[1].code='NIGHTPORT_OTHER',x=>x.cases[1].scenarioState.rollback=null,x=>x.cases[2].independentlyVerified=false]){const bad=structuredClone(s);mutate(bad);assert.throws(()=>validateBboardExternal(bad));}
});
