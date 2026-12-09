import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {makeMembershipVectors,rootOfPath} from './membership-vectors.mjs';
import {applyWitness,validateWitness} from './witness-policy.mjs';
import {argumentExpressions} from './typed-inputs.mjs';
test('real Merkle paths have the current root; old path is valid only for old root',()=>{
  const c=makeMembershipVectors().cases;
  const decode=v=>applyWitness({kind:'typed',value:v},{})[1];
  for(const i of [0,1,4,5])assert.deepEqual(rootOfPath(decode(c[i].witnesses.memberPath.value)),decode(c[i].args[0]));
  assert.notDeepEqual(rootOfPath(decode(c[3].witnesses.memberPath.value)),decode(c[3].args[0]));
  assert.notDeepEqual(decode(c[4].args[0]),decode(c[0].args[0]));
  assert.notDeepEqual(decode(c[2].witnesses.memberLeaf.value),decode(c[2].witnesses.memberPath.value).leaf);
});
test('typed witness expression preserves path BigInts, byte types and fresh values',()=>{
  const spec=makeMembershipVectors().cases[0].witnesses.memberPath;
  const state={counter:'7'};
  const [next,a]=applyWitness(spec,state);const [,b]=applyWitness(spec,state);
  assert.equal(next,state);assert.notEqual(a,b);assert.notEqual(a.leaf,b.leaf);
  const expr=argumentExpressions({args:[spec.value],witnesses:{}})[0];
  const js=vm.runInNewContext(expr,{Uint8Array,ArrayBuffer});
  assert.ok(js.leaf instanceof Uint8Array);assert.equal(js.path[0].sibling.field,a.path[0].sibling.field);
  assert.equal(typeof js.path[0].goes_left,'boolean');
});
test('typed witnesses reject malformed payloads, reserved fields, excessive trees',()=>{
  for(const w of [{kind:'typed'},{kind:'typed',value:{kind:'bytes',hex:'0'}},{kind:'typed',value:{kind:'field',value:'-1'}},{kind:'typed',value:JSON.parse('{"kind":"struct","fields":{"__proto__":{"kind":"boolean","value":true}}}')},{kind:'typed',value:{kind:'array',items:Array(65).fill({kind:'boolean',value:true})}}])assert.throws(()=>validateWitness(w));
});
