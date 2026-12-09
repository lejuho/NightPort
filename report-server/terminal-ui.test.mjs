import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,originValue,FIXTURES,COMMAND_HELP} from './terminal-ui.mjs';
const env={root:'/mnt/c/My Project',windowsProject:'C:\\My Project',distro:'Ubuntu-24.04'};
test('Windows USB plan explicitly selects distro and preserves argument boundaries',()=>{
 const p=plan({fixture:'rollback',transport:'usb',rebuild:true},env);
 assert.equal(p.exe,'powershell.exe');assert.ok(p.args.includes('-Usb'));assert.ok(p.args.includes('-RebuildApk'));assert.ok(p.args.includes('Ubuntu-24.04'));assert.ok(p.args.includes('C:\\My Project\\scripts\\dev.ps1'));
});
test('manifest paths are passed as a single argument, never shell-expanded',()=>{
 const manifest='/tmp/my bundle/$(touch nope)/manifest.json';const p=plan({manifest,transport:'ngrok'},env);
 assert.equal(p.args[p.args.indexOf('-Manifest')+1],manifest);assert.ok(!p.args.includes('-Usb'));assert.ok(!p.args.includes('-RebuildApk'));
});
test('native Linux USB setup is explicit and does not start ngrok',()=>{
 const p=plan({fixture:'hello',transport:'usb'}, {root:'/repo'});assert.equal(p.usbSetup,true);assert.ok(p.args.includes('--usb'));
 assert.throws(()=>plan({fixture:'hello',transport:'usb',rebuild:true},{root:'/repo'}));
});
test('reject malformed selections and origins before launch',()=>{
 for(const x of ['http://localhost','https://u:p@host','https://host/path','https://host/?token=x'])assert.throws(()=>originValue(x));
 assert.equal(originValue('https://demo.ngrok-free.dev/'),'https://demo.ngrok-free.dev');
 assert.throws(()=>plan({fixture:'../bad',transport:'usb'},env));assert.throws(()=>plan({fixture:'hello',manifest:'/a',transport:'usb'},env));
});
test('help covers guided and scriptable workflows',()=>{assert.equal(FIXTURES.length,9);for(const key of ['inspect','init','pack','run','ui'])assert.ok(COMMAND_HELP[key]);});
