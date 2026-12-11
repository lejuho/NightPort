import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {checkReport} from '../scripts/check-bboard-onboarding.mjs';

async function fixture(t) {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'onboarding-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const cases=['post','other-take-down','author-take-down'].map((caseId,i)=>({
    caseId,circuitId:i?'takeDown':'post',status:'PASS',executionComparison:'MATCH',
    independentlyVerified:i!==1,verificationKind:i===1?'device-execution-observation':'native-proof-verification',
    assertions:i===1?'NOT_REQUESTED':'PASS',reason:i===1?'EXPECTED_REJECTION_MATCHED':null,code:i===1?'NIGHTPORT_BBOARD_NOT_OWNER':null,
    ledger:{before:{sequence:'1'},after:{sequence:i===2?'2':'1'}},
    scenarioState:{private:{before:{witnessCalls:i===0?'0':'1'},after:{witnessCalls:i===2?'2':'1'}},
      rollback:i===1?{restored:true,attemptedLedger:{sequence:'1'},attemptedPrivate:{witnessCalls:'2'}}:null},
    resultPath:caseId+'.json'
  }));
  const summary={contract:'external-bboard-auth',status:'PASS',scenario:{mode:'sequential-v2',fields:['sequence'],privateFields:['witnessCalls']},cases};
  for(const c of cases.filter(c=>c.independentlyVerified)) {
    const checks=['result','ledger.state','ledger.message.is_some',...(c.caseId==='post'?['ledger.message.value']:[]),'ledger.sequence'].map(path=>({path,status:'PASS',pcMatch:true,deviceMatch:true}));
    await fs.writeFile(path.join(dir,c.resultPath),JSON.stringify({assertions:{status:'PASS',checks}}));
  }
  const file=path.join(dir,'summary.json');
  const save=()=>fs.writeFile(file,JSON.stringify(summary));await save();
  return {dir,file,summary,save};
}
test('standalone onboarding checker accepts the complete expected result',async t=>{
  const f=await fixture(t);assert.equal((await checkReport(f.file)).length,3);
});
test('onboarding checker rejects incomplete, unverified and false rejection claims',async t=>{
  const f=await fixture(t),original=structuredClone(f.summary);
  for(const mutate of [s=>s.status='INCOMPLETE',s=>s.cases[0].independentlyVerified=false,s=>s.cases[1].independentlyVerified=true,s=>s.cases[1].scenarioState.rollback.restored=false,s=>s.cases.pop()]){
    Object.assign(f.summary,structuredClone(original));mutate(f.summary);await f.save();await assert.rejects(checkReport(f.file));
  }
});
test('onboarding checker rejects missing, duplicated and mismatched assertions',async t=>{
  const f=await fixture(t),p=path.join(f.dir,'post.json'),original=JSON.parse(await fs.readFile(p));
  for(const mutate of [r=>r.assertions.checks.pop(),r=>r.assertions.checks[0].deviceMatch=false,r=>r.assertions.checks[1].path='result',r=>r.assertions.status='FAIL']){
    const r=structuredClone(original);mutate(r);await fs.writeFile(p,JSON.stringify(r));await assert.rejects(checkReport(f.file));
  }
  await fs.unlink(p);await assert.rejects(checkReport(f.file));
});
test('onboarding checker refuses report paths outside the session',async t=>{
  const f=await fixture(t);const sibling=f.dir+'-outside.json';
  await fs.copyFile(path.join(f.dir,'post.json'),sibling);t.after(()=>fs.rm(sibling,{force:true}));
  f.summary.cases[0].resultPath=path.relative(f.dir,sibling);await f.save();await assert.rejects(checkReport(f.file),/escapes session/);
});
