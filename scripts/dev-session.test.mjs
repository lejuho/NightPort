import test from 'node:test';
import assert from 'node:assert/strict';
import {options,tunnelOrigin} from './dev-session.mjs';
test('session options preserve USB, manifest and fixture selection',()=>{
 assert.deepEqual(options([]),{fixture:'map',usb:false});
 assert.equal(options(['--fixture','map-lifecycle','--usb']).usb,true);
 assert.equal(options(['--manifest','/tmp/a.json']).manifest,'/tmp/a.json');
 for(const args of [['--fixture'],['--fixture','invalid'],['--usb','--origin','https://example.test'],['--unknown']])assert.throws(()=>options(args));
});
test('only one HTTPS tunnel to the intended local port is selected',()=>{
 const t={proto:'https',public_url:'https://test.ngrok-free.app',config:{addr:'http://localhost:8787'}};
 assert.equal(tunnelOrigin({tunnels:[t]}),'https://test.ngrok-free.app');
 assert.throws(()=>tunnelOrigin({tunnels:[t,t]}));
 assert.throws(()=>tunnelOrigin({tunnels:[{...t,config:{addr:'http://localhost:9000'}}]}));
 assert.throws(()=>tunnelOrigin({tunnels:[{...t,public_url:'https://example.test/path'}]}));
});
