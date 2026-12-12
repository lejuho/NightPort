import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {EventEmitter} from 'node:events';
import {compileOptions,compileContract} from './compile.mjs';

test('compile validates options and never overwrites existing output',async()=>{
 assert.throws(()=>compileOptions(['--source','a']),/nightport compile/);
 assert.throws(()=>compileOptions(['--source','a','--managed','b','--managed','c']),/nightport compile/);
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-compile-'));
 try{
  const source=path.join(root,'source with spaces.compact');await fs.writeFile(source,'test');
  const managed=path.join(root,'new output');let called=false;
  const launch=(exe,args,opt)=>{called=true;assert.equal(exe,'compact');assert.deepEqual(args,['compile','+0.31.0',source,managed]);assert.equal(opt.shell,false);
   const child=new EventEmitter();child.kill=()=>{};setImmediate(async()=>{await fs.mkdir(path.join(managed,'compiler'));await fs.writeFile(path.join(managed,'compiler','contract-info.json'),'{}');child.emit('exit',0);});return child;};
  await compileContract({source,managed},{platform:'linux',launch});assert.equal(called,true);
  called=false;await assert.rejects(compileContract({source,managed},{platform:'linux',launch}),/EEXIST/);assert.equal(called,false);
  await assert.rejects(compileContract({source,managed:path.join(root,'fail')},{platform:'linux',launch:()=>{const child=new EventEmitter();child.kill=()=>{};setImmediate(()=>child.emit('exit',7));return child;}}),/exit 7/);
  await assert.rejects(compileContract({source,managed},{platform:'win32',launch}),/Linux/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
