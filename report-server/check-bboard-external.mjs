import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
export function validateBboardExternal(s){
 assert.equal(s.contract,'external-bboard-auth');assert.equal(s.status,'PASS');assert.equal(s.cases.length,3);
 assert.deepEqual(s.scenario,{mode:'sequential-v2',fields:['sequence'],privateFields:['witnessCalls']});
 const ids=['post','other-take-down','author-take-down'];
 return s.cases.map((c,i)=>{
  assert.equal(c.caseId,ids[i]);assert.equal(c.circuitId,i?'takeDown':'post');assert.equal(c.status,'PASS');assert.equal(c.executionComparison,'MATCH');
  assert.deepEqual(c.ledger,{before:{sequence:'1'},after:{sequence:i===2?'2':'1'}});
  assert.deepEqual(c.scenarioState.private,{before:{witnessCalls:i===0?'0':'1'},after:{witnessCalls:i===2?'2':'1'}});
  if(i===1){
   assert.equal(c.independentlyVerified,false);assert.equal(c.verificationKind,'device-execution-observation');
   assert.equal(c.reason,'EXPECTED_REJECTION_MATCHED');assert.equal(c.code,'NIGHTPORT_BBOARD_NOT_OWNER');
   assert.deepEqual(c.scenarioState.rollback,{restored:true,attemptedLedger:{sequence:'1'},attemptedPrivate:{witnessCalls:'2'}});
  }else{
   assert.equal(c.independentlyVerified,true);assert.equal(c.verificationKind,'native-proof-verification');assert.equal(c.assertions,'PASS');assert.equal(c.scenarioState.rollback,null);
  }
  return {case:c.caseId,result:i===1?'EXPECTED REJECTION + ROLLBACK':'PROOF VERIFIED',comparison:c.executionComparison};
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  let file=process.argv[2];
  if(!file){const root=path.resolve('reports/verified'),found=[];
   for(const e of await fs.readdir(root,{withFileTypes:true}))if(e.isDirectory()){
    const p=path.join(root,e.name,'summary.json');try{const s=JSON.parse(await fs.readFile(p,'utf8'));if(s.contract==='external-bboard-auth')found.push({p,time:(await fs.stat(p)).mtimeMs});}catch(e){if(e.code!=='ENOENT')throw e;}
   }
   found.sort((a,b)=>b.time-a.time);file=found[0]?.p;if(!file)throw Error('No external-bboard-auth report found');
  }
  console.log(path.resolve(file));console.table(validateBboardExternal(JSON.parse(await fs.readFile(file,'utf8'))));
  console.log('PASS: author post; other author rejected with rollback; original author deletes. 2 independent proofs, 3 execution matches. No on-chain submission.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
