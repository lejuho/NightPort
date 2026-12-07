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

test('multi-circuit pack preserves keys and validates each different argument count',async t=>{
 const f=await fixture(t);delete f.c.circuit;
 f.info.circuits.push({name:'add',pure:false,proof:true,arguments:[{name:'n'}]});
 await fs.writeFile(path.join(f.managed,'compiler/contract-info.json'),JSON.stringify(f.info));
 for(const p of ['keys/add.prover','keys/add.verifier','zkir/add.bzkir'])await fs.writeFile(path.join(f.managed,p),'add-key');
 f.c.cases.push({id:'add-five',circuit:'add',args:[{kind:'uint64',value:'5'}],witnesses:{},expect:{outcome:'prove'}});await f.save();
 await prepareBundle(f.managed,f.config,f.out);
 const m=JSON.parse(await fs.readFile(path.join(f.out,'manifest.json')));
 assert.deepEqual(m.contract.circuits.map(c=>c.name),['go','add']);
 assert.equal(await fs.readFile(path.join(f.out,'keys/add.verifier'),'utf8'),'add-key');
 f.c.cases[1].args=[];await f.save();
 await assert.rejects(prepareBundle(f.managed,f.config,f.out+'-invalid'),/argument mismatch/);
 await assert.rejects(fs.access(f.out+'-invalid'));
});
