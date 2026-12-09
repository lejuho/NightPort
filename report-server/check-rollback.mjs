import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export function checkRollback(s){
  assert.equal(s.contract,'merkle-rollback');assert.equal(s.status,'PASS');assert.equal(s.cases.length,6);
  const names=['insert-first','member-first','insert-second','stale-rollback','path-rollback','member-after'];
  const states=[['0','1'],['1','2'],['2','3'],['3','3'],['3','3'],['3','4']];
  return s.cases.map((c,i)=>{
    const bad=i===3||i===4;assert.equal(c.caseId,names[i]);assert.equal(c.status,'PASS');assert.equal(c.executionComparison,'MATCH');
    assert.equal(c.independentlyVerified,!bad);assert.equal(c.verificationKind,bad?'device-execution-observation':'native-proof-verification');
    assert.deepEqual(c.ledger,{before:{steps:states[i][0]},after:{steps:states[i][1]}});
    assert.deepEqual(c.scenarioState.private,{before:{attempts:i===0?null:states[i][0]},after:{attempts:states[i][1]}});
    if(bad){assert.equal(c.code,i===3?'NIGHTPORT_MEMBER_STALE_ROOT':'NIGHTPORT_MEMBER_PATH');assert.deepEqual(c.scenarioState.rollback,{restored:true,attemptedLedger:{steps:'4'},attemptedPrivate:{attempts:'4'}});}
    else assert.equal(c.scenarioState.rollback,null);
    return {case:c.caseId,public:states[i].join(' -> '),private:c.scenarioState.private.before.attempts+' -> '+c.scenarioState.private.after.attempts,attempt:bad?'4 -> restored 3':'',result:bad?'EXPECTED REJECTION':'PROOF VERIFIED'};
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    let file=process.argv[2];
    if(!file){const root=path.resolve('reports/verified'),found=[];for(const d of await fs.readdir(root,{withFileTypes:true}))if(d.isDirectory()){const p=path.join(root,d.name,'summary.json');try{const s=JSON.parse(await fs.readFile(p,'utf8'));if(s.contract==='merkle-rollback')found.push({p,t:(await fs.stat(p)).mtimeMs});}catch(e){if(e.code!=='ENOENT')throw e;}}found.sort((a,b)=>b.t-a.t);file=found[0]?.p;if(!file)throw Error('No rollback suite report');}
    console.log(file);console.table(checkRollback(JSON.parse(await fs.readFile(file,'utf8'))));
    console.log('PASS: 4 independent proofs; 2 expected rejections with public/private rollback; 6 execution comparisons MATCH. Final membership uses the pre-rejection R2. No on-chain submission.');
  }catch(e){console.error(e.message);process.exitCode=1;}
}
