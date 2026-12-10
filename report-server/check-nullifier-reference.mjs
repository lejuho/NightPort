import assert from 'node:assert/strict';
import * as runtime from '@midnight-ntwrk/compact-runtime';
import {executeReference} from './reference-worker.mjs';
import {canonical} from './execution-comparison.mjs';
import {EXPECTED} from './nullifier-vectors.mjs';
const r=await executeReference(process.argv[2],runtime);
assert.equal(canonical(r),canonical(await executeReference(process.argv[2],runtime)));
assert.equal(r.steps.length,EXPECTED.length);
for(let i=0;i<EXPECTED.length;i++){
 const [id,,b,a,c0,c1,code]=EXPECTED[i],s=r.steps[i];
 assert.equal(s.outcome,code?'error':'success');if(code)assert.equal(s.errorCode,code);
 assert.deepEqual(s.ledger,{before:{steps:String(b),consumed:String(c0)},after:{steps:String(a),consumed:String(c1)}});
 assert.deepEqual(s.scenarioState.private,{before:{attempts:i===0?null:String(b)},after:{attempts:String(a)}});
 if(code)assert.deepEqual(s.scenarioState.rollback,{restored:true,attemptedLedger:{steps:'4',consumed:i===3?'1':'2'},attemptedPrivate:{attempts:'4'}});
 else assert.equal(s.scenarioState.rollback,null);
 console.log('PASS PC nullifier: '+id+' / '+(code??'success'));
}
console.log('PASS PC: notes A/B consumed once; rejected writes restored; forged nullifier absent. Mobile execution/proving NOT RUN.');
