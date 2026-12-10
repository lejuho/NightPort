import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { CompactTypeBytes } from '@midnight-ntwrk/compact-runtime';
import { collectAssertions } from './assertion-values.mjs';
const bridge=fs.readFileSync(new URL('../app/src/main/assets/nightport/bytes-bridge.js',import.meta.url),'utf8');
function setup(){
  class Bytes extends CompactTypeBytes {}
  const context=vm.createContext({__compactRuntime:{CompactTypeBytes:Bytes},Uint8Array});
  vm.runInContext(bridge,context);
  return {Bytes,context};
}
test('full length native JSON bytes become Uint8Array with exact leading zeros',()=>{
  const {Bytes}=setup();const tail=[9];const input=[[0,1,254,255],tail];
  const out=new Bytes(4).fromValue(input);
  assert.ok(out instanceof Uint8Array);assert.deepEqual([...out],[0,1,254,255]);assert.deepEqual(input,[tail]);
  assert.deepEqual(collectAssertions({ledger:{owner:{}}},null,{owner:out}).ledger.owner,{kind:'bytes',hex:'0001feff'});
});
test('padding, empty Bytes and already typed Bytes retain descriptor semantics',()=>{
  const {Bytes}=setup();
  for(const [n,input,want] of [[4,[1,2],[1,2,0,0]],[4,[],[0,0,0,0]],[0,[],[]],[4,new Uint8Array([0,1,254,255]),[0,1,254,255]]]){
    const out=new Bytes(n).fromValue([input]);assert.ok(out instanceof Uint8Array);assert.deepEqual([...out],want);
  }
});
test('malformed bytes rejected without silently truncating or consuming input',()=>{
  const {Bytes}=setup();
  for(const head of [[256],[-1],[1.5],[NaN],['1'],new Array(1),[1,2,3,4,5],null]){
    const input=[head];assert.throws(()=>new Bytes(4).fromValue(input),/NIGHTPORT_BYTES/);assert.equal(input.length,1);
  }
});
test('bridge is idempotent and genuine arrays remain arrays in observations',()=>{
  const {Bytes,context}=setup();const first=Bytes.prototype.fromValue;vm.runInContext(bridge,context);assert.equal(Bytes.prototype.fromValue,first);
  const obs=collectAssertions({ledger:{vector:{},nested:{}}},null,{vector:[0,1,254,255],nested:{owner:new Bytes(4).fromValue([[0,1,254,255]])}});
  assert.equal(obs.ledger.vector.kind,'array');assert.equal(obs.ledger.nested.fields.owner.kind,'bytes');
});
