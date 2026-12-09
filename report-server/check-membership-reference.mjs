import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as rt from '@midnight-ntwrk/compact-runtime';
import {executeReference} from './reference-worker.mjs';
import {canonical} from './execution-comparison.mjs';
let temp;
try {
  if(!process.argv[2])throw Error('Bundle directory required');
  const bundle=path.resolve(process.argv[2]);
  const m=JSON.parse(await fs.readFile(path.join(bundle,'manifest.json'),'utf8'));
  assert.equal(m.contract.name,'merkle-membership');assert.equal(m.cases.length,6);
  temp=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-membership-'));
  await fs.cp(bundle,temp,{recursive:true});
  for(const c of m.cases){
    await fs.writeFile(path.join(temp,'manifest.json'),JSON.stringify({...m,cases:[c]}));
    const a=await executeReference(temp,rt),b=await executeReference(temp,rt);
    assert.equal(canonical(a),canonical(b),'deterministic execution');
    if(c.expect.outcome==='prove')assert.equal(a.outcome,'success');
    else {assert.equal(a.outcome,'error');assert.equal(a.stage,'execute');assert.equal(a.errorCode,c.expect.code);}
    console.log('PASS PC membership:',c.id,a.outcome,a.errorCode??'');
  }
  console.log('PC execution only. Mobile execution and proof generation NOT RUN.');
}catch(e){console.error(e.stack??e);process.exitCode=1;}
finally{if(temp)await fs.rm(temp,{recursive:true,force:true});}
