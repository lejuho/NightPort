import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as runtime from '@midnight-ntwrk/compact-runtime';
import {executeReference} from './reference-worker.mjs';
import {canonical} from './execution-comparison.mjs';
const r=await executeReference(process.argv[2],runtime);
assert.equal(canonical(r),canonical(await executeReference(process.argv[2],runtime)));
assert.equal(r.steps.length,6);
for(let i=0;i<6;i++){
  const s=r.steps[i],bad=i===3||i===4;
  assert.equal(s.outcome,bad?'error':'success');
  if(bad){assert.deepEqual(s.ledger,{before:{steps:'3'},after:{steps:'3'}});assert.deepEqual(s.scenarioState.rollback,{restored:true,attemptedLedger:{steps:'4'},attemptedPrivate:{attempts:'4'}});}
}
assert.deepEqual(r.steps[5].scenarioState.private,{before:{attempts:'3'},after:{attempts:'4'}});
console.log('PASS PC rollback: two attempts changed steps/private 3 -> 4, restored 3; valid R2 membership retry succeeded. Mobile proving NOT RUN.');
