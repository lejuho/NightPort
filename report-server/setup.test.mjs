import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {setupOptions,downloadPinned,installApk,setup} from './setup.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
async function temp(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-setup-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return dir;}
test('setup defaults to USB and rejects ambiguous flags',()=>{
  assert.deepEqual(setupOptions([]),{transport:'usb',installApk:false});
  assert.equal(setupOptions(['--install-apk']).installApk,true);
  assert.equal(setupOptions(['--origin','https://example.org/']).origin,'https://example.org');
  for(const args of [['--usb','--ngrok'],['--install-apk','--install-apk'],['--origin','http://example.org'],['--origin','https://example.org/path'],['--serial'],['--ngrok','--serial','phone'],['--unknown']])assert.throws(()=>setupOptions(args));
});
test('pinned download streams, reuses verified bytes, and refuses corrupt cache',async t=>{
  const dir=await temp(t),bytes=Buffer.from('fixture'),asset={name:'example.bin',bytes:bytes.length,sha256:hash(bytes)};let requests=0;
  const fetcher=async()=>{requests++;return {ok:true,url:'https://example.org/file',body:[bytes.subarray(0,2),bytes.subarray(2)]};};
  const file=await downloadPinned(asset,dir,fetcher);assert.deepEqual(await fs.readFile(file),bytes);
  assert.equal(await downloadPinned(asset,dir,fetcher),file);assert.equal(requests,1);
  await fs.writeFile(file,'corrupt');await assert.rejects(downloadPinned(asset,dir,fetcher),/SHA256/);assert.equal(requests,1);
});
test('oversize, wrong hashes and non-HTTPS downloads never publish assets',async t=>{
  const dir=await temp(t),asset={name:'bad.bin',bytes:2,sha256:hash('ok')};
  for(const response of [{ok:true,url:'https://example.org',body:[Buffer.from('long')]},{ok:true,url:'https://example.org',body:[Buffer.from('no')]},{ok:true,url:'http://example.org',body:[Buffer.from('ok')]}]){
    await assert.rejects(downloadPinned(asset,dir,async()=>response));assert.deepEqual(await fs.readdir(dir),[]);
  }
});
test('APK installation converts WSL paths and never uses uninstall',()=>{
  const calls=[],run=(exe,args)=>{calls.push([exe,args]);return exe==='wslpath'?'C:\\APK folder\\release.apk':'Success';};
  installApk('/mnt/c/sdk/adb.exe','phone','/tmp/release.apk',{run,platform:'linux'});
  assert.deepEqual(calls[1],['/mnt/c/sdk/adb.exe',['-s','phone','install','-r','C:\\APK folder\\release.apk']]);
  assert.throws(()=>installApk('adb','phone','/tmp/app.apk',{run:()=> 'Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE]',platform:'linux'}),/not confirmed/);
});
test('setup prepares verifier/example and checks environment without installing APK by default',async t=>{
  const root=await temp(t),calls=[];
  const deps={root,platform:'linux',arch:'x64',log:()=>{},
    download:async(asset,dir)=>{calls.push(asset.name);await fs.mkdir(dir,{recursive:true});const file=path.join(dir,asset.name);await fs.writeFile(file,JSON.stringify({schema:1}));return file;},
    install:async()=>({version:'0.6.1-rc.2'}),usb:()=>({adb:'adb',serial:'phone'}),
    run:(exe,args)=>{assert.equal(exe,'tar');const dir=path.join(args.at(-1),'nightport-bboard-example','bundle');return fs.mkdir(dir,{recursive:true}).then(()=>fs.writeFile(path.join(dir,'manifest.json'),'{}'));},
    doctor:async()=>({status:'PREREQUISITES_CHECKED',checks:[]})};
  // setup supports an async extraction adapter for tests as well as the synchronous CLI runner.
  const result=await setup(setupOptions([]),deps);assert.equal(result.serial,'phone');await fs.access(result.manifest);
  assert.equal(calls.length,2);assert.ok(calls.every(n=>!n.endsWith('.apk')));
  await assert.rejects(setup(setupOptions([]),{...deps,doctor:async()=>({status:'BLOCKED',checks:[]})}),/blocked/);
});
