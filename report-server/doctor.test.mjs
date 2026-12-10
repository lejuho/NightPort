import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {doctor,formatDoctor} from './doctor.mjs';
import {inspectManaged,packProject,parseArgs} from './project-cli.mjs';
const deps={inspectManaged,packProject};
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'external doctor project '));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const managed=path.join(root,'build');for(const d of ['compiler','contract','keys','zkir'])await fs.mkdir(path.join(managed,d),{recursive:true});
 const info={'compiler-version':'0.31.0','runtime-version':'0.16.0',circuits:[{name:'advance',pure:false,proof:true,arguments:[{name:'n',type:{'type-name':'Uint',maxval:255}}]}],witnesses:[],contracts:[]};
 const save=()=>fs.writeFile(path.join(managed,'compiler/contract-info.json'),JSON.stringify(info));await save();
 // This source throws if executed. A static doctor must not execute it.
 await fs.writeFile(path.join(managed,'contract/index.js'),"import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nthrow Error('MUST_NOT_EXECUTE');\nexport class Contract { initialState(...args_0){if(args_0.length !== 1)throw Error();} }\n");
 for(const f of ['keys/advance.prover','keys/advance.verifier','zkir/advance.bzkir'])await fs.writeFile(path.join(managed,f),'fake-test-only');
 const tests=path.join(root,'tests.json');const config={schema:1,name:'external',cases:[{id:'first',circuit:'advance',args:[{kind:'uint64',value:'1'}],witnesses:{},expect:{outcome:'prove'}}]};
 const saveConfig=()=>fs.writeFile(tests,JSON.stringify(config));await saveConfig();return {root,managed,tests,info,config,save,saveConfig};
}
test('doctor accepts external project without executing source or changing inputs',async t=>{
 const f=await fixture(t),before=await fs.readFile(f.tests,'utf8');const r=await doctor(f,deps);
 assert.equal(r.status,'READY_FOR_DEVICE_TEST');assert.equal(r.deviceCompatibility,'NOT_CHECKED');assert.equal(r.proofVerification,'NOT_RUN');
 assert.equal(await fs.readFile(f.tests,'utf8'),before);assert.deepEqual((await fs.readdir(f.root)).sort(),['build','tests.json']);
 assert.ok(r.checks.some(c=>c.id==='packer-preflight'&&c.status==='PASS'));assert.match(formatDoctor(r,'ko'),/실기|APK/);
});
test('doctor blocks missing artifacts and unsupported toolchain',async t=>{
 const f=await fixture(t);f.info['compiler-version']='0.36.1';await f.save();assert.equal((await doctor(f,deps)).status,'BLOCKED');
 f.info['compiler-version']='0.31.0';await f.save();await fs.unlink(path.join(f.managed,'keys/advance.verifier'));assert.equal((await doctor(f,deps)).status,'BLOCKED');
});
test('doctor reports argument and initialization failures separately',async t=>{
 const f=await fixture(t);f.config.cases[0].args=[{kind:'TODO'}];f.config.initialization={constructorArgs:[{kind:'boolean',value:true}]};await f.saveConfig();
 const r=await doctor(f,deps);assert.equal(r.status,'BLOCKED');assert.ok(r.checks.filter(c=>c.status==='FAIL').length>=2);
});
test('doctor retains packer restrictions and rejects empty keys',async t=>{
 const f=await fixture(t);f.config.unrecognized=true;await f.saveConfig();let r=await doctor(f,deps);assert.equal(r.status,'BLOCKED');assert.ok(r.checks.some(c=>c.id==='packer-preflight'&&c.status==='FAIL'));
 delete f.config.unrecognized;await f.saveConfig();await fs.writeFile(path.join(f.managed,'keys/advance.prover'),'');r=await doctor(f,deps);assert.equal(r.status,'BLOCKED');
});
test('CLI doctor JSON, help and exit codes work from external directory',async t=>{
 const f=await fixture(t),cli=fileURLToPath(new URL('./project-cli.mjs',import.meta.url)),run=promisify(execFile);
 const args=[cli,'doctor','--managed','build','--tests','tests.json','--json'];
 const {stdout}=await run(process.execPath,args,{cwd:f.root});assert.equal(JSON.parse(stdout).status,'READY_FOR_DEVICE_TEST');
 assert.match((await run(process.execPath,[cli,'doctor','--help'])).stdout,/preflight/);
 f.config.cases[0].args=[];await f.saveConfig();await assert.rejects(run(process.execPath,args,{cwd:f.root}),e=>e.code===1&&JSON.parse(e.stdout).status==='BLOCKED');
 assert.throws(()=>parseArgs(['doctor','--managed','build']));assert.throws(()=>parseArgs(['doctor','--managed','build','--tests','tests.json','--out','x']));
});
