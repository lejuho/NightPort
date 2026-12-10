import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {witnessScaffold,writeNewDrafts,DRAFT_MARKER} from './witness-scaffold.mjs';
import {moduleProgram} from './witness-module.mjs';
import {initTests,packProject,inspectManaged,parseArgs} from './project-cli.mjs';
import {doctor} from './doctor.mjs';
const witness={name:'nextCounter',arguments:[{name:'delta',type:{'type-name':'Uint',maxval:255}}],'result type':{'type-name':'Uint',maxval:255}};
async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'adapter external '));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const managed=path.join(root,'compiled');for(const d of ['compiler','contract','keys','zkir'])await fs.mkdir(path.join(managed,d),{recursive:true});
 await fs.writeFile(path.join(managed,'compiler/contract-info.json'),JSON.stringify({'compiler-version':'0.31.0','runtime-version':'0.16.0',circuits:[{name:'advance',pure:false,proof:true,arguments:[]}],witnesses:[witness],contracts:[]}));
 await fs.writeFile(path.join(managed,'contract/index.js'),"import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nexport class Contract { initialState(...args_0){if(args_0.length !== 1)throw Error();} }\n");
 for(const f of ['keys/advance.prover','keys/advance.verifier','zkir/advance.bzkir'])await fs.writeFile(path.join(managed,f),'test-only');
 return {root,managed,name:'external',tests:path.join(root,'settings','mobile.json'),'witness-module':path.join(root,'adapters','mobile.mjs'),out:path.join(root,'bundle')};
}
test('scaffold preserves parameter order, typed shape hints and throws until implemented',()=>{
 const s=witnessScaffold([witness]);assert.match(s,/context, arg0/);assert.match(s,/uint64/);assert.match(s,/255/);
 const c=vm.createContext({});vm.runInContext(s.replace('export const witnesses','globalThis.witnesses'),c);
 assert.throws(()=>c.witnesses.nextCounter({},1n),/NOT_IMPLEMENTED/);assert.throws(()=>moduleProgram(s),/Implement generated/);
 assert.throws(()=>witnessScaffold([]),/No compiler witnesses/);
});
test('init wires relative module paths; doctor blocks draft then edited module packs unchanged contract',async t=>{
 const f=await fixture(t),before=await fs.readFile(path.join(f.managed,'contract/index.js'),'utf8');
 const r=await initTests(f);assert.equal(r.witnessModule,f['witness-module']);
 const config=JSON.parse(await fs.readFile(f.tests,'utf8'));assert.equal(config.witnessModule,'../adapters/mobile.mjs');assert.deepEqual(config.cases[0].witnesses.nextCounter,{kind:'module',export:'nextCounter'});
 assert.equal((await doctor(f,{inspectManaged,packProject})).status,'BLOCKED');await assert.rejects(packProject(f),/Implement generated/);
 const source=await fs.readFile(f['witness-module'],'utf8');await fs.writeFile(f['witness-module'],source.replace("throw Error('"+DRAFT_MARKER+": nextCounter');",'return [context.privateState, arg0];'));
 assert.equal((await doctor(f,{inspectManaged,packProject})).status,'READY_FOR_DEVICE_TEST');await packProject(f);
 assert.equal(await fs.readFile(path.join(f.managed,'contract/index.js'),'utf8'),before);
 const ctx=vm.createContext({});vm.runInContext(moduleProgram(await fs.readFile(f['witness-module'],'utf8')),ctx);
 const result=ctx.__nightportInvokeModuleWitness('nextCounter',{privateState:{n:'3'}},[5n]);assert.equal(result[1],5n);assert.equal(result[0].n,'3');
});
test('existing module or settings never overwritten and partial draft removed',async t=>{
 const f=await fixture(t);await fs.mkdir(path.dirname(f['witness-module']),{recursive:true});await fs.writeFile(f['witness-module'],'keep');
 await assert.rejects(initTests(f),/EEXIST/);assert.equal(await fs.readFile(f['witness-module'],'utf8'),'keep');await assert.rejects(fs.access(f.tests));
 await fs.unlink(f['witness-module']);await fs.mkdir(path.dirname(f.tests),{recursive:true});await fs.writeFile(f.tests,'keep settings');
 await assert.rejects(initTests(f),/EEXIST/);assert.equal(await fs.readFile(f.tests,'utf8'),'keep settings');await assert.rejects(fs.access(f['witness-module']));
});
test('same output path rejected before creating files and legacy init stays available',async t=>{
 const f=await fixture(t);await assert.rejects(writeNewDrafts([[f.tests,'a'],[f.tests,'b']]),/different paths/);await assert.rejects(fs.access(f.tests));
 const {['witness-module']:ignored,...legacy}=f;await initTests(legacy);const c=JSON.parse(await fs.readFile(f.tests,'utf8'));assert.equal(c.witnessModule,undefined);assert.equal(c.cases[0].witnesses.nextCounter.kind,'TODO');
 assert.equal(parseArgs(['init','--managed','m','--tests','t','--witness-module','w'])['witness-module'],'w');
});
