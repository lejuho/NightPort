import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {findCandidates,listFolder,pickPath,pickNewFile,tail} from './terminal-files.mjs';

async function project(){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-files-'));
 const write=async(rel,text)=>{const p=path.join(root,rel);await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,text);return p;};
 await write('build/counter/compiler/contract-info.json','{}');
 await write('build/counter/keys/x.json','{"schema":1,"cases":[{"circuit":"a"}]}');
 await write('node_modules/dep/compiler/contract-info.json','{}');
 await write('test/mobile.json','{"schema":1,"name":"t","cases":[{"id":"a","circuit":"add"}]}');
 await write('test/other.json','{"schema":1,"cases":[{"label":"not a test"}]}');
 await write('package.json','{"schema":1,"cases":[]}');
 await write('bundle/manifest.json','{"schema":2,"cases":[]}');
 await write('bundle/extra.json','{"schema":1,"cases":[{"circuit":"a"}]}');
 return root;
}
const rel=(root,list)=>list.map(f=>path.relative(root,f.path).split(path.sep).join('/'));

test('candidates: compiled folders, test files and bundles are recognised; generated and dependency folders are skipped',async()=>{
 const root=await project();
 try{
  assert.deepEqual(rel(root,await findCandidates(root,'managed')),['build/counter']);
  assert.deepEqual(rel(root,await findCandidates(root,'tests')),['test/mobile.json']);
  assert.deepEqual(rel(root,await findCandidates(root,'manifest')),['bundle/manifest.json']);
  const names=(await listFolder(root,'managed')).map(e=>e.name+(e.match?'*':''));
  assert.deepEqual(names,['build/','bundle/','test/']);
  assert.deepEqual((await listFolder(path.join(root,'build'),'managed')).map(e=>e.name+(e.match?'*':'')),['counter/*']);
  assert.deepEqual((await listFolder(path.join(root,'test'),'tests')).map(e=>e.name+(e.match?'*':'')),['mobile.json*','other.json']);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});

test('picker: a found candidate, typing, browsing and paging all resolve to an absolute path',async()=>{
 const root=await project();
 try{
  const run=async(picks,answers=[],opts={})=>{const screens=[];const ui={busy:()=>()=>{},ask:async()=>{const a=answers.shift();if(a===undefined)throw Error('BACK');return a;},
   report:async(title,lines,items)=>{screens.push({lines,items:items.map(i=>i[0])});const p=picks.shift();if(p===undefined)throw Error('BACK');return p;}};
   return {value:await pickPath(ui,{title:'T',kind:'managed',root,...opts}),screens};};
  const first=await run([0]);
  assert.equal(first.value,path.join(root,'build','counter'));
  assert.deepEqual(first.screens[0].items,['./build/counter','Browse folders','Type a path']);
  // Esc in the input returns to the list; a typed relative path is resolved.
  const typed=await run([2,2],[undefined,'build/counter']);
  assert.equal(typed.value,path.resolve('build/counter'));
  // Browse: enter build/, then choose counter/ (a match is picked, not entered).
  const browsed=await run([1,1,1]);
  assert.deepEqual(browsed.screens[1].items,['../','build/','bundle/','test/','Back']);
  assert.deepEqual(browsed.screens[2].items,['../','counter/','Back']);
  assert.equal(browsed.value,path.join(root,'build','counter'));
  // Back from the browser returns to the candidates.
  const back=await run([1,4,0]);assert.equal(back.value,path.join(root,'build','counter'));
  // Paging keeps the extra choices on every page.
  const many=Array.from({length:10},(_,i)=>({path:path.join(root,'c'+i),mtime:0}));
  const paged=await run([8,1],[],{find:async()=>many});
  assert.deepEqual(paged.screens[0].items.slice(8),['More','Browse folders','Type a path']);
  assert.deepEqual(paged.screens[1].items,['./c8','./c9','Previous','Browse folders','Type a path']);
  assert.equal(paged.value,path.join(root,'c9'));
  await assert.rejects(run([]),/BACK/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});

test('new file: a free name in the current folder is offered, and long paths keep their end',async()=>{
 const root=await project();
 try{
  await fs.writeFile(path.join(root,'nightport-tests.json'),'{}');
  const seen=[];const ui={ask:async()=>'x/y.json',report:async(t,l,items)=>{seen.push(items[0][0]);return 0;}};
  assert.equal(await pickNewFile(ui,{title:'T',root}),path.join(root,'nightport-tests-2.json'));
  assert.deepEqual(seen,['Create ./nightport-tests-2.json']);
  assert.equal(await pickNewFile({...ui,report:async()=>1},{title:'T',root}),path.resolve('x/y.json'));
  assert.equal(tail('./a/very/long/path/build/counter',16),'…h/build/counter');
 }finally{await fs.rm(root,{recursive:true,force:true});}
});


test('candidate limits apply inside a single folder; symlink cycles are not searched',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-limits-'));
 try {
  for(let i=0;i<30;i++)await fs.writeFile(path.join(root,`test-${i}.json`),JSON.stringify({schema:1,cases:[{circuit:'x'}]}));
  await fs.symlink(root,path.join(root,'cycle'),'dir');
  assert.equal((await findCandidates(root,'tests',{limit:3})).length,3);
  assert.equal((await findCandidates(root,'tests',{visits:2})).length,1);
  await fs.mkdir(path.join(root,'nested','compiler','contract-info.json'),{recursive:true});
  assert.deepEqual(await findCandidates(root,'managed'),[]);
  assert.equal(tail('😀😀abc',4),'…abc');
 } finally {await fs.rm(root,{recursive:true,force:true});}
});
