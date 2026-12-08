import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import * as runtime from '@midnight-ntwrk/compact-runtime';
import {executeReference} from './reference-worker.mjs';
let temp;
try {
  if(!process.argv[2])throw Error('Usage: node check-map-reference.mjs <bundle-directory>');
  const root=path.resolve(process.argv[2]);
  const manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  assert.equal(manifest.contract.name,'map-insert');
  const result=await executeReference(root,runtime);
  assert.deepEqual(result.steps.map(s=>s.ledger.after.steps),['1','2','3','4']);
  temp=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-map-control-'));
  await fs.cp(root,temp,{recursive:true});
  const write=async m=>fs.writeFile(path.join(temp,'manifest.json'),JSON.stringify(m));
  // A lookup of the previously inserted key must fail if the state was reset.
  const reset=structuredClone(manifest);
  delete reset.scenario;
  const {ledgerAfter,...read}=reset.cases[1];reset.cases=[read];
  await write(reset);
  const missing=await executeReference(temp,runtime);
  assert.equal(missing.errorCode,'NIGHTPORT_MAP_MISSING');
  // Keep the insertion but deliberately expect the wrong stored value.
  const wrong=structuredClone(manifest);wrong.cases=wrong.cases.slice(0,2);
  wrong.cases[1].args[1].value='43';
  await write(wrong);
  await assert.rejects(()=>executeReference(temp,runtime),/NIGHTPORT_MAP_VALUE/);
  console.log('PASS PC Map reference: insert/read/insert/read-both; reset and wrong-value controls rejected.');
}catch(e){console.error(e.stack??e.message);process.exitCode=1;}
finally{if(temp)await fs.rm(temp,{recursive:true,force:true});}
