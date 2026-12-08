import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as runtime from '@midnight-ntwrk/compact-runtime';
import {executeReference} from './reference-worker.mjs';
const root=path.resolve(process.argv[2]??'');
let temp;
try {
  if(!process.argv[2])throw Error('Usage: node check-private-counter-reference.mjs <bundle-directory>');
  const m=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  assert.equal(m.contract.name,'private-counter');assert.equal(m.cases.length,3);
  const seq=await executeReference(root,runtime);
  assert.deepEqual(seq.steps.map(s=>s.ledger.after.calls),['1','2','3']);
  temp=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-reset-control-'));
  await fs.cp(root,temp,{recursive:true});
  const {ledgerAfter,...step}=m.cases[1];
  delete m.scenario;m.cases=[step];
  await fs.writeFile(path.join(temp,'manifest.json'),JSON.stringify(m));
  const reset=await executeReference(temp,runtime);
  assert.equal(reset.outcome,'error');assert.equal(reset.errorCode,'NIGHTPORT_PRIVATE_COUNTER');
  console.log('PASS PC reference: carried private counter accepted 1,2,3; reset state rejected expected=2.');
}catch(e){console.error(e.stack??e.message);process.exitCode=1;}
finally{if(temp)await fs.rm(temp,{recursive:true,force:true});}
