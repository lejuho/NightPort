import test from 'node:test';
import assert from 'node:assert/strict';
import { decimal, validateInputs, argumentExpressions } from './typed-inputs.mjs';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const vectors=JSON.parse(readFileSync(new URL('./type-vectors.json',import.meta.url),'utf8'));
for (const c of vectors) test('typed vector: '+c.name,()=>{
  const run=()=>argumentExpressions({args:c.args,witnesses:{}});
  if(c.valid) assert.doesNotThrow(run); else assert.throws(run);
});
test('generated expressions preserve actual JS types, order, leading zeros and precision',()=>{
  const args=argumentExpressions({args:vectors[0].args,witnesses:{}});
  const values=args.map(e=>vm.runInNewContext(e));
  assert.equal(values[0],true);
  assert.equal(Object.prototype.toString.call(values[1]),'[object Uint8Array]');
  assert.deepEqual(Array.from(values[1]),[0,1,254,255]);
  assert.deepEqual(Array.from(values[2]),[0n,18446744073709551615n]);
  assert.equal(values[3].enabled,false);
  assert.equal(values[3].nested.values[0],true);
  assert.deepEqual(Array.from(values[3].nested.tag),[255]);
});
test('generated values work in a typed fixture function',()=>{
  const c={args:[{kind:'boolean',value:true},{kind:'bytes',hex:'0001'},
    {kind:'array',items:[{kind:'uint64',value:'5'}]},
    {kind:'struct',fields:{amount:{kind:'uint64',value:'7'}}}],witnesses:{}};
  const out=vm.runInNewContext(`((flag,tag,list,payload)=>flag && tag instanceof Uint8Array && tag.length===2 && tag[0]===0 && list[0]+payload.amount===12n)(${argumentExpressions(c).join(',')})`);
  assert.equal(out,true);
});
test('uint64 boundaries retain precision and produce BigInt expressions',()=>{
  const t={args:[{kind:'uint64',value:'18446744073709551615'}],witnesses:{localSecret:{kind:'uint8',value:'255'}}};
  assert.deepEqual(argumentExpressions(t),['18446744073709551615n']);
  assert.equal(decimal('0',64),'0');
  for(const v of ['18446744073709551616','-1','01','1.5','1e3','42n','0);evil()',42,null,'']) assert.throws(()=>decimal(v,64));
  assert.throws(()=>decimal('256',8));
});
test('only explicit supported input and witness shapes accepted',()=>{
  validateInputs({args:[],witnesses:{}});
  validateInputs({args:[{kind:'uint64',value:'5'}],witnesses:{localSecret:{kind:'uint8',value:'42'}}});
  for(const t of [{args:['5n'],witnesses:{}},{args:[],witnesses:{'a-b':{kind:'uint8',value:'42'}}},{args:[],witnesses:{localSecret:{kind:'uint64',value:'42'}}},{args:[],witnesses:JSON.parse('{"constructor":{"kind":"uint8","value":"42"}}')},{args:[],witnesses:[]}]) assert.throws(()=>validateInputs(t));
});
