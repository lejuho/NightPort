import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as rt from '@midnight-ntwrk/compact-runtime';
import {hashVectors,fieldHex} from './make-hash-vectors.mjs';
import {checkMembership} from './check-membership.mjs';
const bridge=fs.readFileSync(new URL('../app/src/main/assets/nightport/hash-bridge.js',import.meta.url),'utf8');
const fromHex=h=>{let n=0n;const b=Buffer.from(h,'hex');for(let i=b.length-1;i>=0;i--)n=(n<<8n)+BigInt(b[i]);return n;};
function ctx(callback){const c=vm.createContext({__compactRuntime:rt,Uint8Array,ArrayBuffer,__witness___nightport_crypto:callback});vm.runInContext(bridge,c);return c.__compactRuntime;}
test('hash bridge encodes all 80 native requests and decodes field results without precision loss',()=>{
  for(const v of hashVectors()){
    let called=0;
    const r=ctx(raw=>{called++;assert.deepEqual(JSON.parse(raw),v.request);return 'null|BYTES|'+Array.from(Buffer.from(v.expected,'hex')).join(',');});
    const q=v.request;
    const output=q.op==='degrade'?r.degradeToTransient(new Uint8Array(Buffer.from(q.bytes,'hex'))):r.transientHash(new rt.CompactTypeVector(q.fields.length,rt.CompactTypeField),q.fields.map(fromHex));
    assert.equal(fieldHex(output),v.expected);assert.equal(called,1);
  }
});
test('hash bridge rejects unsupported alignment and invalid native responses',()=>{
  const r=ctx(()=>{throw Error('should not reach native');});
  assert.throws(()=>r.transientHash(new rt.CompactTypeBytes(32),new Uint8Array(32)),/field atoms/);
  assert.throws(()=>r.degradeToTransient(new Uint8Array(31)),/Bytes/);
  for(const output of ['null|BYTES|0','null|BYTES|'+Array(32).fill(256).join(','),'null|BYTES|'+Array(32).fill(255).join(','),'{}|BYTES|'+Array(32).fill(0).join(',')]){
    assert.throws(()=>ctx(()=>output).degradeToTransient(new Uint8Array(32)));
  }
});
test('membership report distinguishes expected rejection from verified proofs',()=>{
  const rows=[['member-first',null],['member-second',null],['bad-leaf','NIGHTPORT_MEMBER_LEAF'],['bad-path','NIGHTPORT_MEMBER_PATH'],['stale-root','NIGHTPORT_MEMBER_STALE_ROOT'],['member-after',null]];
  const s={contract:'merkle-membership',status:'PASS',cases:rows.map(([caseId,code])=>({caseId,circuitId:'checkMembership',status:'PASS',executionComparison:'MATCH',independentlyVerified:!code,verificationKind:code?'device-execution-observation':'native-proof-verification',code,reason:code?'EXPECTED_REJECTION_MATCHED':null}))};
  assert.equal(checkMembership(s).length,6);
  s.cases[2].independentlyVerified=true;assert.throws(()=>checkMembership(s));
});
