import test from 'node:test';
import assert from 'node:assert/strict';
import {publicOrigin,sessionPayload} from './public-origin.mjs';
test('USB default and HTTPS public origin preserve session identity',()=>{
  assert.equal(publicOrigin(undefined,8787),'http://127.0.0.1:8787');
  assert.equal(publicOrigin('https://example.ngrok-free.app/',8787),'https://example.ngrok-free.app');
  assert.equal(publicOrigin('https://test.example:8443',8787),'https://test.example:8443');
  const s={prefix:'/s/'+'a'.repeat(64),bundleHash:'b'.repeat(64),expiresAt:123};
  const a=sessionPayload(publicOrigin(undefined,8787),s),b=sessionPayload(publicOrigin('https://test.example',8787),s);
  assert.equal(b.base,'https://test.example'+s.prefix);
  assert.deepEqual({...a,base:b.base},b);
});
test('public origin rejects ambiguous URLs and embedded session paths',()=>{
  for(const s of ['http://test.example','https://u:p@test.example','https://test.example/s/token','https://test.example?x','https://test.example#x','https://test.example/../','https://test.example\\evil',' https://test.example','https://test.example:0','https://test.example:65536','https://test.example/%2f','https://test.example/?'])assert.throws(()=>publicOrigin(s,8787),s);
});
