import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import * as runtime from '@midnight-ntwrk/compact-runtime';
import {executeReference} from './reference-worker.mjs';
let temp;
try {
  if(!process.argv[2])throw Error('Bundle directory required');
  const root=path.resolve(process.argv[2]);
  const manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  assert.equal(manifest.contract.name,'merkle-insert');
  const result=await executeReference(root,runtime);
  assert.deepEqual(result.steps.map(s=>s.ledger.after.steps),['1','2','3','4','5']);
  temp=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-merkle-control-'));
  await fs.cp(root,temp,{recursive:true});
  async function rejected(change){
    const m=structuredClone(manifest);change(m.cases);
    await fs.writeFile(path.join(temp,'manifest.json'),JSON.stringify(m));
    await assert.rejects(()=>executeReference(temp,runtime),/NIGHTPORT_ROOT_MISMATCH/);
  }
  await rejected(c=>{c[2].args=structuredClone(c[0].args);}); // empty root after insertion
  await rejected(c=>{c[4].args=structuredClone(c[2].args);}); // stale first root
  await rejected(c=>{c[1].args[0].hex='33'.repeat(32);}); // wrong inserted leaf
  console.log('PASS PC Merkle: 5 steps; empty/stale roots and changed leaf rejected.');
}catch(e){console.error(e.stack??e.message);process.exitCode=1;}
finally{if(temp)await fs.rm(temp,{recursive:true,force:true});}
