import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import * as runtime from '@midnight-ntwrk/compact-runtime';
import {executeReference} from './reference-worker.mjs';
let temp;
try {
  if(!process.argv[2])throw Error('Usage: node check-map-lifecycle-reference.mjs <bundle-directory>');
  const root=path.resolve(process.argv[2]);
  const manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  assert.equal(manifest.contract.name,'map-lifecycle');
  const result=await executeReference(root,runtime);
  assert.deepEqual(result.steps.map(s=>s.ledger.after.steps),Array.from({length:9},(_,i)=>String(i+1)));
  temp=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-map-lifecycle-control-'));
  await fs.cp(root,temp,{recursive:true});
  async function reject(cases,code) {
    const m=structuredClone(manifest);
    m.cases=structuredClone(cases).map((c,i)=>({...c,ledgerAfter:{steps:String(i+1)}}));
    await fs.writeFile(path.join(temp,'manifest.json'),JSON.stringify(m));
    await assert.rejects(()=>executeReference(temp,runtime),new RegExp(code));
  }
  // Old value must no longer match after replacement.
  const stale=structuredClone(manifest.cases.slice(0,6));
  stale[5].args[1].value='42';
  await reject(stale,'NIGHTPORT_MAP_VALUE');
  // A deleted key cannot be read as if it were still present.
  await reject([...manifest.cases.slice(0,7),{...manifest.cases[1],id:'read-deleted'}],'NIGHTPORT_MAP_MISSING');
  // Absence check must actually reject an entry that has not been deleted.
  await reject([manifest.cases[0],manifest.cases[7]],'NIGHTPORT_MAP_STILL_PRESENT');
  console.log('PASS PC Map lifecycle: 9 steps; stale value, deleted lookup and false absence rejected.');
}catch(e){console.error(e.stack??e.message);process.exitCode=1;}
finally{if(temp)await fs.rm(temp,{recursive:true,force:true});}
