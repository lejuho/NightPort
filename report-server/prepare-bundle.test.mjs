import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {prepareBundle} from './prepare-bundle.mjs';

async function fixture(t) {
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-pack-test-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const managed=path.join(root,'managed'),config=path.join(root,'tests.json'),out=path.join(root,'output');
  for(const d of ['compiler','contract','keys','zkir'])await fs.mkdir(path.join(managed,d),{recursive:true});
  const info={'compiler-version':'0.31.0','runtime-version':'0.16.0',circuits:[{name:'go',pure:false,proof:true,arguments:[]}],witnesses:[],contracts:[]};
  await fs.writeFile(path.join(managed,'compiler/contract-info.json'),JSON.stringify(info));
  await fs.writeFile(path.join(managed,'contract/index.js'),"import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nexport class Contract {}\n");
  for(const p of ['keys/go.prover','keys/go.verifier','zkir/go.bzkir'])await fs.writeFile(path.join(managed,p),'test-only');
  const c={schema:1,name:'demo',circuit:'go',cases:[{id:'normal',circuit:'go',args:[],witnesses:{},expect:{outcome:'prove'}}]};
  const save=()=>fs.writeFile(config,JSON.stringify(c));await save();
  return {managed,config,out,c,save,info};
}
test('packs ordered cases with comparison and byte-identical keys',async t=>{
  const f=await fixture(t);f.c.cases.push({...f.c.cases[0],id:'again'});await f.save();
  await prepareBundle(f.managed,f.config,f.out);
  const m=JSON.parse(await fs.readFile(path.join(f.out,'manifest.json')));
  assert.deepEqual(m.cases.map(c=>c.id),['normal','again']);assert.equal(m.executionComparison.mode,'proof-data-v1');
  assert.equal(await fs.readFile(path.join(f.out,'keys/go.verifier'),'utf8'),'test-only');
});
test('never overwrites existing output',async t=>{
  const f=await fixture(t);await fs.mkdir(f.out);await fs.writeFile(path.join(f.out,'keep'),'original');
  await assert.rejects(prepareBundle(f.managed,f.config,f.out),/EEXIST/);
  assert.equal(await fs.readFile(path.join(f.out,'keep'),'utf8'),'original');
});
test('later invalid case leaves no published bundle',async t=>{
  const f=await fixture(t);f.c.cases.push({...f.c.cases[0],id:'bad',args:[{kind:'boolean',value:true}]});await f.save();
  await assert.rejects(prepareBundle(f.managed,f.config,f.out));await assert.rejects(fs.access(f.out));
});
test('duplicate IDs rejected',async t=>{
  const f=await fixture(t);f.c.cases.push(f.c.cases[0]);await f.save();
  await assert.rejects(prepareBundle(f.managed,f.config,f.out),/duplicate|중복/);await assert.rejects(fs.access(f.out));
});
test('missing typed witness rejected before output creation',async t=>{
  const f=await fixture(t);f.info.witnesses=[{name:'secret',arguments:[],'result type':{'type-name':'Boolean'}}];
  await fs.writeFile(path.join(f.managed,'compiler/contract-info.json'),JSON.stringify(f.info));
  await assert.rejects(prepareBundle(f.managed,f.config,f.out),/Witness names do not match/);await assert.rejects(fs.access(f.out));
});
