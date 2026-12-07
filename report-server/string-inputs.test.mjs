import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {argumentExpressions} from './typed-inputs.mjs';
const expr=value=>argumentExpressions({args:[{kind:'string',value}],witnesses:{}})[0];
for(const [id,s] of Object.entries({empty:'',ascii:'Hello NightPort',korean:'안녕하세요, 미드나잇!',emoji:'🌙🔐🚀',escaping:'"\\\n\r\t\0\u2028\u2029',injection:'");globalThis.pwned=true;//',combining:'e\u0301',boundary:'🌙'.repeat(1024)})) {
  test('string roundtrip '+id,()=>{const context=vm.createContext({});assert.equal(vm.runInContext(expr(s),context),s);assert.equal(context.pwned,undefined);});
}
test('string size measured in UTF-8 bytes',()=>{assert.throws(()=>expr('🌙'.repeat(1025)));assert.throws(()=>expr('a'.repeat(4097)));});
test('string rejects malformed Unicode and coerced values',()=>{for(const v of ['\ud800','\udc00','\ud800x',42,null,{},true])assert.throws(()=>expr(v));});
test('string supports nested containers',()=>{
 const [s]=argumentExpressions({args:[{kind:'struct',fields:{messages:{kind:'array',items:[{kind:'string',value:'한글🌙'}]}}}],witnesses:{}});
 assert.equal(vm.runInNewContext(s).messages[0],'한글🌙');
});
