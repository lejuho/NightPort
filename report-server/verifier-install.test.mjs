import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {installVerifier,validateAsset} from './verifier-install.mjs';
const b=Buffer.alloc(32);b.write('\x7fELF');b[4]=2;b[5]=1;b.writeUInt16LE(62,18);
const manifest={schema:1,version:'0.6.1-rc.2',platform:'linux-x64',bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),url:'https://example.com/verifier'};
test('install validates local ELF and checksum; failed replacement preserves selection',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-install-'));try{
 const asset=path.join(root,'asset');await fs.writeFile(asset,b);
 const opt={root,asset,platform:'linux',arch:'x64'};const r=await installVerifier(manifest,opt);assert.equal(r.status,'INSTALLED');
 assert.deepEqual(await fs.readFile(r.binary),b);assert.equal((await installVerifier(manifest,opt)).sha256,manifest.sha256);
 await assert.rejects(installVerifier({...manifest,sha256:'0'.repeat(64)},opt),/mismatch/);
 assert.equal(JSON.parse(await fs.readFile(path.join(root,'current.json'))).sha256,manifest.sha256);
 await assert.rejects(installVerifier(manifest,{...opt,platform:'win32'}),/Linux/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('network failures and oversize response never select a verifier',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-network-'));try{
 const opt={root,platform:'linux',arch:'x64'};
 await assert.rejects(installVerifier({...manifest,url:'http://example.com/file'},opt),/HTTPS/);
 await assert.rejects(installVerifier(manifest,{...opt,fetcher:async()=>({ok:false})}),/failed/);
 await assert.rejects(installVerifier(manifest,{...opt,fetcher:async()=>({ok:true,url:manifest.url,body:(async function*(){yield Buffer.alloc(33);})()})}),/too large/);
 assert.deepEqual(await fs.readdir(root),[]);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('reject unsupported release metadata',()=>{for(const change of [{version:'../../x'},{sha256:'no'},{bytes:1},{platform:'win32-x64'}])assert.throws(()=>validateAsset({...manifest,...change}));});
