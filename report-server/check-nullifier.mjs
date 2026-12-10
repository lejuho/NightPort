import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {EXPECTED} from './nullifier-vectors.mjs';
export function checkNullifier(s){
 assert.equal(s.contract,'nullifier-once');assert.equal(s.status,'PASS');assert.equal(s.cases.length,9);
 return s.cases.map((c,i)=>{
  const [id,circuit,b,a,c0,c1,code]=EXPECTED[i];
  assert.equal(c.caseId,id);assert.equal(c.circuitId,circuit);assert.equal(c.status,'PASS');assert.equal(c.executionComparison,'MATCH');
  assert.equal(c.independentlyVerified,!code);assert.equal(c.verificationKind,code?'device-execution-observation':'native-proof-verification');
  assert.deepEqual(c.ledger,{before:{steps:String(b),consumed:String(c0)},after:{steps:String(a),consumed:String(c1)}});
  assert.deepEqual(c.scenarioState.private,{before:{attempts:i===0?null:String(b)},after:{attempts:String(a)}});
  if(code){assert.equal(c.code,code);assert.equal(c.reason,'EXPECTED_REJECTION_MATCHED');assert.deepEqual(c.scenarioState.rollback,{restored:true,attemptedLedger:{steps:'4',consumed:i===3?'1':'2'},attemptedPrivate:{attempts:'4'}});}
  else assert.equal(c.scenarioState.rollback,null);
  return {case:id,steps:b+' -> '+a,consumed:c0+' -> '+c1,result:code?'EXPECTED REJECTION':'PROOF VERIFIED',code:code??''};
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  let file=process.argv[2];
  if(!file){const root=path.resolve('reports/verified'),found=[];for(const d of await fs.readdir(root,{withFileTypes:true}))if(d.isDirectory()){
   const p=path.join(root,d.name,'summary.json');try{const s=JSON.parse(await fs.readFile(p,'utf8'));if(s.contract==='nullifier-once')found.push({p,t:(await fs.stat(p)).mtimeMs});}catch(e){if(e.code!=='ENOENT')throw e;}
  }found.sort((a,b)=>b.t-a.t);file=found[0]?.p;if(!file)throw Error('No nullifier-once suite report');}
  console.log(file);console.table(checkNullifier(JSON.parse(await fs.readFile(file,'utf8'))));
  console.log('PASS: 6 independent proofs; 3 expected device rejections; 9 execution comparisons MATCH. Local application nullifiers only: no assets, concurrency or on-chain submission checked.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
