import test from 'node:test';
import assert from 'node:assert/strict';
import {compareExecution,canonical} from './execution-comparison.mjs';
import {normalizeProofData} from './reference-worker.mjs';
const proofData={input:{value:[[0,1,255]],alignment:[]},output:{value:[],alignment:[]},public_transcript:[{addi:{immediate:1}}],private_transcript_outputs:[{value:[[42]],alignment:[]}]};
const ref={outcome:'success',proofData};
test('proof data matches across key order, not merely proof validity',()=>{
  assert.equal(compareExecution(ref,{outcome:'success',proofData:structuredClone(proofData)}).status,'MATCH');
  assert.equal(canonical({b:2,a:1}),canonical({a:1,b:2}));
});
for(const field of Object.keys(proofData))test('changing '+field+' fails comparison',()=>{
  const p=structuredClone(proofData);p[field]=[];
  const result=compareExecution(ref,{outcome:'success',proofData:p});
  assert.equal(result.status,'MISMATCH');assert.deepEqual(result.differentFields,[field]);
});
test('missing data and errors cannot pass normal comparison',()=>{
  for(const x of [undefined,{}, {outcome:'error'}, {outcome:'success',proofData:{}}])assert.equal(compareExecution(ref,x).status,'MISMATCH');
  assert.equal(compareExecution(null,{}).status,'NOT_CHECKED');
});
test('assertion comparison checks phase, code and exception type',()=>{
  const r={outcome:'error',stage:'execute',errorCode:'NIGHTPORT_BYTES'};
  const a={outcome:'error',stage:'execute',errorCode:'NIGHTPORT_BYTES',errorType:'CircuitExecutionException'};
  assert.equal(compareExecution(r,a).status,'MATCH');
  for(const patch of [{stage:'load'},{errorCode:'NIGHTPORT_ARRAY'},{errorType:'IOException'},{outcome:'success'}])assert.equal(compareExecution(r,{...a,...patch}).status,'MISMATCH');
});
test('normalization preserves byte boundaries, integers and order; rejects opaque data',()=>{
  const p={input:{value:[new Uint8Array([0,255])],alignment:[]},output:{value:[],alignment:[]},publicTranscript:[{idx:{cached:false,path:[]}},{addi:{immediate:1n}}],privateTranscriptOutputs:[]};
  const n=normalizeProofData(p);assert.deepEqual(n.input.value,[[0,255]]);assert.equal(n.public_transcript[0].idx.pushPath,false);assert.equal(n.public_transcript[1].addi.immediate,'1');
  assert.throws(()=>normalizeProofData({...p,input:{__wbg_ptr:1}}));
});
