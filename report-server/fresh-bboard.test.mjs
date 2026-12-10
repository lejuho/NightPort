import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {prepareFresh} from '../scripts/prepare-bboard-fresh.mjs';
test('fresh project copies inputs only, preserves bytes, refuses existing output',async t=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'fresh-bboard-'));t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const files=['external/bboard/contract/src/bboard.compact','external/bboard/LICENSE','external/bboard/UPSTREAM.json','external/bboard-onboarding/mobile.tests.json','external/bboard-onboarding/witnesses.mjs'];
 for(const f of files){await fs.mkdir(path.dirname(path.join(temp,f)),{recursive:true});await fs.writeFile(path.join(temp,f),'input:'+f);}
 const dest=path.join(temp,'new project');await prepareFresh(dest,temp);
 assert.equal(await fs.readFile(path.join(dest,'src/bboard.compact'),'utf8'),'input:'+files[0]);
 assert.deepEqual((await fs.readdir(dest)).sort(),['LICENSE','UPSTREAM.json','fresh-inputs.json','mobile.tests.json','src','witnesses.mjs']);
 const receipt=JSON.parse(await fs.readFile(path.join(dest,'fresh-inputs.json')));assert.equal(receipt.files.length,5);assert(receipt.files.every(f=>/^[a-f0-9]{64}$/.test(f.sha256)));
 await assert.rejects(prepareFresh(dest,temp),{code:'EEXIST'});
 await fs.unlink(path.join(temp,files[0]));const missing=path.join(temp,'missing');await assert.rejects(prepareFresh(missing,temp));await assert.rejects(fs.access(missing));
});
