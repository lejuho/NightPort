import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as runtime from '@midnight-ntwrk/compact-runtime';
const source=fs.readFileSync(new URL('../app/src/main/assets/nightport/merkle-bridge.js',import.meta.url),'utf8');
function setup(hash){
 class StateValue { constructor(data){this._data=data;} encode(){return JSON.stringify(this._data);} }
 const context=vm.createContext({Uint8Array,__compactRuntime:{StateValue,checkRuntimeVersion:v=>assert.equal(v,'0.16.0')},__native_persistentHash_aligned:hash});
 vm.runInContext(source,context);return context.__compactRuntime;
}
function alignedHash(s){const a=JSON.parse(s);const type={alignment:()=>a.alignment,toValue:()=>a.value.map(v=>new Uint8Array(v))};return JSON.stringify([Array.from(runtime.persistentHash(type,null))]);}
test('bridge encodes empty bounded trees and refuses invalid depths',()=>{
 const r=setup(alignedHash);
 for(const height of [2,8,32])assert.deepEqual(JSON.parse(r.StateValue.newBoundedMerkleTree(new r.StateBoundedMerkleTree(height)).encode()),{tag:'boundedMerkleTree',content:[height,{}]});
 for(const height of [1,33,2.5,'8',null])assert.throws(()=>new r.StateBoundedMerkleTree(height));
 assert.throws(()=>r.StateValue.newBoundedMerkleTree({height:8}));
});
test('bridge computes official leaf hashes without PC fixture values',()=>{
 const r=setup(alignedHash),type=new runtime.CompactTypeBytes(32);
 for(const byte of [0,1,17,34,255]){
  const a={value:type.toValue(new Uint8Array(32).fill(byte)),alignment:type.alignment()};
  const got=r.leafHash(a),expected=runtime.leafHash(a);
  assert.deepEqual(Array.from(got.value[0]),Array.from(expected.value[0]));
  assert.equal(JSON.stringify(got.alignment),JSON.stringify(expected.alignment));
 }
});
test('bridge fails closed for missing or invalid native hash output',()=>{
 const a={value:[new Uint8Array([1])],alignment:[{tag:'atom',value:{tag:'bytes',length:1}}]};
 for(const response of ['null','{"error":"bad"}','[]','[[256]]'])assert.throws(()=>setup(()=>response).leafHash(a));
 assert.throws(()=>setup(undefined).leafHash(a));
});
