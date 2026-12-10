import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
export function validateBboardSummary(s){
  assert.equal(s.contract,'external-bboard');assert.equal(s.status,'PASS');
  assert.deepEqual(s.scenario,{mode:'sequential-v1',fields:['sequence']});
  assert.equal(s.cases.length,2);
  return s.cases.map((c,i)=>{
    assert.equal(c.caseId,i?'take-down':'post');assert.equal(c.circuitId,i?'takeDown':'post');
    assert.equal(c.status,'PASS');assert.equal(c.independentlyVerified,true);
    assert.equal(c.verificationKind,'native-proof-verification');assert.equal(c.executionComparison,'MATCH');
    assert.deepEqual(c.ledger,{before:{sequence:'1'},after:{sequence:i?'2':'1'}});
    return {case:c.caseId,circuit:c.circuitId,sequence:i?'1 -> 2':'1 -> 1',proof:'VERIFIED',comparison:'MATCH'};
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    let file=process.argv[2];
    if(!file){const root=path.resolve('reports/verified'),found=[];
      for(const e of await fs.readdir(root,{withFileTypes:true}))if(e.isDirectory()){
        const p=path.join(root,e.name,'summary.json');
        try{const s=JSON.parse(await fs.readFile(p,'utf8'));if(s.contract==='external-bboard')found.push({p,time:(await fs.stat(p)).mtimeMs});}catch(e){if(e.code!=='ENOENT')throw e;}
      }
      found.sort((a,b)=>b.time-a.time);file=found[0]?.p;if(!file)throw Error('No BBoard report found');
    }
    const s=JSON.parse(await fs.readFile(file,'utf8'));console.log(file);console.table(validateBboardSummary(s));
    console.log('PASS BBoard: post -> takeDown; 2 independent proofs; 2 execution comparisons MATCH; sequence 1 -> 1 -> 2. No on-chain submission.');
  }catch(e){console.error(e.message);process.exitCode=1;}
}
