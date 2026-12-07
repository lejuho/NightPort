import test from 'node:test';
import assert from 'node:assert/strict';
import { validateManifest } from './manifest-validation.mjs';
import { asScript } from './pack-compiled.mjs';
function manifest() {
  return { schema:2, compatibility:{compactc:'0.31.0',compactRuntime:'0.16.0',kuira:'0.1.0-alpha05'},
    contract:{name:'paired-counter',circuits:[{name:'advance'}]},
    environment:{networkId:'undeployed',contractAddress:'22'.repeat(32),coinPublicKeyHex:'00'.repeat(32),blockTimeSecs:1796643283,constructorArgs:[],initialPrivateState:'{}'},
    cases:[{id:'normal',circuit:'advance',args:[],witnesses:{},expect:{outcome:'prove'}}] };
}
test('different no-argument contract accepted; unsafe or unsupported shapes rejected', () => {
  validateManifest(manifest());
  for(const change of [m=>m.contract.circuits[0].name='../advance',m=>m.cases[0].circuit='increment',m=>m.cases[0].args=[1],m=>m.cases[0].witnesses={secret:{}},m=>m.environment.constructorArgs=[1],m=>m.environment.blockTimeSecs=1796643283000,m=>m.compatibility.compactRuntime='0.21.0']) {
    const m=manifest();change(m);assert.throws(()=>validateManifest(m));
  }
});
test('generated module adaptation only accepts expected runtime import', () => {
  const js="import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nexport class Contract {}\nexport function ledger() {}\nexport const pureCircuits = {};";
  assert.ok(asScript(js).includes('class Contract'));
  assert.ok(!asScript(js).includes('export '));
  assert.throws(()=>asScript(js.replace('@midnight-ntwrk/compact-runtime','other')));
  assert.throws(()=>asScript(js.replace("0.16.0","0.21.0")));
  assert.throws(()=>asScript(js+'\nimport x from "other";'));
});
