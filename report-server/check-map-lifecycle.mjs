import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

export function validateMapSummary(s) {
  assert.equal(s.contract,'map-lifecycle');
  assert.equal(s.scenario?.mode,'sequential-v1');
  assert.equal(s.status,'PASS');
  assert.equal(s.cases.length,9);
  const expected=[["insert-first","putNew"],["read-first","check"],["insert-second","putNew"],["read-both","checkPair"],["update-first","updateExisting"],["read-updated-pair","checkPair"],["delete-first","erase"],["confirm-absent","checkAbsent"],["read-survivor","check"]];
  return s.cases.map((c,i)=>{
    assert.equal(c.caseId,expected[i][0]);assert.equal(c.circuitId,expected[i][1]);
    assert.equal(c.status,'PASS');assert.equal(c.independentlyVerified,true);
    assert.equal(c.verificationKind,'native-proof-verification');
    assert.equal(c.executionComparison,'MATCH');
    assert.deepEqual(c.ledger,{before:{steps:String(i)},after:{steps:String(i+1)}});
    return {case:c.caseId,circuit:c.circuitId,stepsBefore:String(i),stepsAfter:String(i+1),proof:'VERIFIED',comparison:'MATCH'};
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    let file=process.argv[2];
    if(!file){
      const root=path.resolve('reports/verified'),found=[];
      for(const e of await fs.readdir(root,{withFileTypes:true}))if(e.isDirectory()){
        const p=path.join(root,e.name,'summary.json');
        try{const s=JSON.parse(await fs.readFile(p,'utf8'));if(s.contract==='map-lifecycle'&&s.scenario?.mode==='sequential-v1')found.push({p,time:(await fs.stat(p)).mtimeMs});}
        catch(e){if(e.code!=='ENOENT')throw e;}
      }
      found.sort((a,b)=>b.time-a.time);file=found[0]?.p;
      if(!file)throw Error('No map-lifecycle report found');
    }
    const rows=validateMapSummary(JSON.parse(await fs.readFile(file,'utf8')));
    console.log(file);console.table(rows);
    console.log('PASS: Map insert/update/delete/read assertions; 9 proofs verified; 9 execution comparisons matched. steps is a progress counter, not a Map snapshot. No on-chain submission.');
  }catch(e){console.error(e.message);process.exitCode=1;}
}
