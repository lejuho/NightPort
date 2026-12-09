import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export function checkMembership(s){
  assert.equal(s.contract,'merkle-membership');assert.equal(s.status,'PASS');assert.equal(s.cases.length,6);
  const wanted=[['member-first',null],['member-second',null],['bad-leaf','NIGHTPORT_MEMBER_LEAF'],['bad-path','NIGHTPORT_MEMBER_PATH'],['stale-root','NIGHTPORT_MEMBER_STALE_ROOT'],['member-after',null]];
  return s.cases.map((c,i)=>{
    const [id,code]=wanted[i];assert.equal(c.caseId,id);assert.equal(c.circuitId,'checkMembership');
    assert.equal(c.status,'PASS');assert.equal(c.executionComparison,'MATCH');
    assert.equal(c.independentlyVerified,!code);
    assert.equal(c.verificationKind,code?'device-execution-observation':'native-proof-verification');
    if(code){assert.equal(c.code,code);assert.equal(c.reason,'EXPECTED_REJECTION_MATCHED');}
    return {case:id,result:code?'EXPECTED REJECTION':'PROOF VERIFIED',comparison:'MATCH',code:code??''};
  });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try {
    let p=process.argv[2];
    if(!p){
      const root=path.resolve('reports/verified'),found=[];
      for(const e of await fs.readdir(root,{withFileTypes:true}))if(e.isDirectory()){
        const file=path.join(root,e.name,'summary.json');
        try{const s=JSON.parse(await fs.readFile(file,'utf8'));if(s.contract==='merkle-membership')found.push({file,t:(await fs.stat(file)).mtimeMs});}catch(e){if(e.code!=='ENOENT')throw e;}
      }
      found.sort((a,b)=>b.t-a.t);p=found[0]?.file;if(!p)throw Error('No membership suite report');
    }
    console.log(p);console.table(checkMembership(JSON.parse(await fs.readFile(p,'utf8'))));
    console.log('PASS: 3 independent proofs; 3 expected device rejections; 6 PC execution comparisons MATCH. No on-chain submission.');
  }catch(e){console.error(e.message);process.exitCode=1;}
}
