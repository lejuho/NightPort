import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {parseArgs,inspectManaged,initTests,packProject} from './project-cli.mjs';
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport external project '));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const managed=path.join(root,'build','my-contract');
 for(const p of ['compiler','contract','keys','zkir'])await fs.mkdir(path.join(managed,p),{recursive:true});
 const info={'compiler-version':'0.31.0','runtime-version':'0.16.0',circuits:[{name:'add',pure:false,proof:true,arguments:[{name:'amount',type:{'type-name':'Uint',maxval:65535}}]}],witnesses:[],contracts:[]};
 const save=()=>fs.writeFile(path.join(managed,'compiler/contract-info.json'),JSON.stringify(info));await save();
 await fs.writeFile(path.join(managed,'contract/index.js'),"import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nexport class Contract {}\n");
 for(const p of ['keys/add.prover','keys/add.verifier','zkir/add.bzkir'])await fs.writeFile(path.join(managed,p),'fake-test-artifact');
 return {root,managed,info,save,tests:path.join(root,'custom name.json'),out:path.join(root,'mobile bundle')};
}
test('CLI rejects ambiguous options and supports explicit existing bundles',()=>{
 assert.deepEqual(parseArgs(['run','--manifest','bundle/manifest.json','--usb']),{command:'run',manifest:'bundle/manifest.json',usb:true});
 for(const a of [['pack','--managed','x'],['run','--manifest','x','--out','y'],['run','--manifest','x','--usb','--origin','https://x'],['inspect','--managed','a','--managed','b']])assert.throws(()=>parseArgs(a));
});
test('inspect reports actual arguments and missing artifact before packing',async t=>{
 const f=await fixture(t);const result=await inspectManaged(f.managed);assert.equal(result.files.length,4);assert.equal(result.circuits[0].arguments[0].name,'amount');
 await fs.unlink(path.join(f.managed,'keys/add.verifier'));await assert.rejects(inspectManaged(f.managed),/ENOENT/);
});
test('init creates explicit TODOs and never overwrites existing tests',async t=>{
 const f=await fixture(t);const r=await initTests(f);assert.equal(r.needsEditing,true);
 const c=JSON.parse(await fs.readFile(f.tests,'utf8'));assert.equal(c.cases[0].args[0].kind,'TODO');
 await assert.rejects(initTests(f),/EEXIST/);await assert.rejects(packProject(f));
 await assert.rejects(fs.access(f.out));
});
test('external paths with spaces pack selected cases and preserve key bytes',async t=>{
 const f=await fixture(t);
 await fs.writeFile(f.tests,JSON.stringify({schema:1,name:'custom',cases:[{id:'five',circuit:'add',args:[{kind:'uint64',value:'5'}],witnesses:{},expect:{outcome:'prove'}}]}));
 const r=await packProject(f);assert.equal(r.manifest,path.join(f.out,'manifest.json'));
 assert.equal(await fs.readFile(path.join(f.out,'keys/add.verifier'),'utf8'),'fake-test-artifact');
 await assert.rejects(packProject(f),/EEXIST/);
});
test('unsupported versions and unsafe metadata names fail before file selection',async t=>{
 const f=await fixture(t);f.info['compiler-version']='0.36.1';await f.save();await assert.rejects(inspectManaged(f.managed),/Supported versions/);
 f.info['compiler-version']='0.31.0';f.info.circuits[0].name='../escape';await f.save();await assert.rejects(inspectManaged(f.managed),/Supported layout/);
});
test('CLI works from the external project directory with relative paths',async t=>{
 const f=await fixture(t);
 const {stdout}=await promisify(execFile)(process.execPath,[fileURLToPath(new URL('./project-cli.mjs',import.meta.url)),'inspect','--managed','build/my-contract'],{cwd:f.root});
 assert.equal(JSON.parse(stdout).circuits[0].name,'add');
});

test('CLI packs typed expected return and ledger assertions with comparison enabled',async t=>{
 const f=await fixture(t);
 const expected={outcome:'prove',result:{kind:'array',items:[]},ledger:{round:{kind:'uint',value:'5'}}};
 await fs.writeFile(f.tests,JSON.stringify({schema:1,name:'custom',cases:[{id:'five',circuit:'add',args:[{kind:'uint64',value:'5'}],witnesses:{},expect:expected}]}));
 await packProject(f);
 const m=JSON.parse(await fs.readFile(path.join(f.out,'manifest.json'),'utf8'));
 assert.deepEqual(m.executionComparison,{mode:'proof-data-v1'});
 assert.deepEqual(m.cases[0].expect,expected);
});
