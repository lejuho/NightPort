import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {splitCircuits} from './proof-circuits.mjs';
import {typeShape} from './compiler-types.mjs';
import {inspectManaged,initTests,packProject} from './project-cli.mjs';
import {validateBboardSummary} from './check-bboard.mjs';
import {asScript} from './pack-compiled.mjs';
import vm from 'node:vm';
const post={name:'post',pure:false,proof:true,arguments:[{name:'message',type:{'type-name':'Opaque',tsType:'string'}}]};
const down={name:'takeDown',pure:false,proof:true,arguments:[]};
const helper={name:'publicKey',pure:true,proof:false,arguments:[]};
test('compiler enum export is preserved when converting generated ESM to a script',()=>{
 const source="import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nexport var State;\n(function(s){s[s.VACANT=0]='VACANT';s[s.OCCUPIED=1]='OCCUPIED';})(State||(State={}));\n";
 const ctx=vm.createContext({__compactRuntime:{checkRuntimeVersion:()=>{}}});new vm.Script(asScript(source)).runInContext(ctx);
 assert.equal(ctx.State.VACANT,0);assert.equal(ctx.State.OCCUPIED,1);
 assert.throws(()=>asScript(source+'\nexport {State};'));
});
test('pure helpers are retained separately; unsafe/ambiguous proof metadata is rejected',()=>{
 assert.deepEqual(splitCircuits({circuits:[post,helper,down]}),{circuits:[post,down],pureCircuits:[helper]});
 for(const circuits of [[helper],[post,{...helper,proof:true}],[{...post,proof:false}],[post,{...helper,name:'post'}],[post,{...helper,name:'../key'}]])assert.throws(()=>splitCircuits({circuits}));
});
test('actual compiler Opaque tsType is accepted without accepting conflicting metadata',()=>{
 for(const t of [{tsType:'string'},{name:'string'},{name:'string',tsType:'string'}])assert.equal(typeShape({'type-name':'Opaque',...t}).kind,'string');
 for(const t of [{tsType:'number'},{name:'number',tsType:'string'},{}])assert.throws(()=>typeShape({'type-name':'Opaque',...t}));
});
test('ordinary CLI packs only proof circuits and rejects direct pure-helper execution',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport bboard '));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const managed=path.join(root,'build'),tests=path.join(root,'tests.json'),out=path.join(root,'bundle');
 for(const d of ['compiler','contract','keys','zkir'])await fs.mkdir(path.join(managed,d),{recursive:true});
 await fs.writeFile(path.join(managed,'compiler/contract-info.json'),JSON.stringify({'compiler-version':'0.31.0','runtime-version':'0.16.0',circuits:[post,down,helper],witnesses:[],contracts:[]}));
 await fs.writeFile(path.join(managed,'contract/index.js'),"import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nexport class Contract {}\nexport const pureCircuits={publicKey:()=>1};\n");
 for(const name of ['post','takeDown'])for(const f of [`keys/${name}.prover`,`keys/${name}.verifier`,`zkir/${name}.bzkir`])await fs.writeFile(path.join(managed,f),'mock-artifact-not-valid-proof');
 const inspection=await inspectManaged(managed);assert.equal(inspection.files.length,7);assert.deepEqual(inspection.pureCircuits.map(c=>c.name),['publicKey']);
 await initTests({managed,tests,name:'external-bboard'});const draft=JSON.parse(await fs.readFile(tests,'utf8'));assert.deepEqual(draft.cases.map(c=>c.circuit),['post','takeDown']);
 draft.cases[0].args=[{kind:'string',value:'hello'}];await fs.writeFile(tests,JSON.stringify(draft));await packProject({managed,tests,out});
 const m=JSON.parse(await fs.readFile(path.join(out,'manifest.json'),'utf8'));assert.deepEqual(m.contract.circuits.map(c=>c.name),['post','takeDown']);
 assert.match(await fs.readFile(path.join(out,m.contract.js),'utf8'),/pureCircuits/);
 draft.cases[0].circuit='publicKey';await fs.writeFile(tests,JSON.stringify(draft));await assert.rejects(packProject({managed,tests,out:path.join(root,'bad')}),/Unknown circuit/);
});
test('BBoard report gate requires two independent proofs, comparisons and sequence continuity',()=>{
 const s={contract:'external-bboard',status:'PASS',scenario:{mode:'sequential-v1',fields:['sequence']},cases:['post','takeDown'].map((c,i)=>({caseId:i?'take-down':'post',circuitId:c,status:'PASS',independentlyVerified:true,verificationKind:'native-proof-verification',executionComparison:'MATCH',ledger:{before:{sequence:'1'},after:{sequence:i?'2':'1'}}}))};
 assert.equal(validateBboardSummary(s).length,2);
 for(const mutate of [s=>s.cases.pop(),s=>s.cases[1].independentlyVerified=false,s=>s.cases[1].executionComparison='MISMATCH',s=>s.cases[1].ledger.before.sequence='0',s=>s.cases[1].circuitId='post']){const bad=structuredClone(s);mutate(bad);assert.throws(()=>validateBboardSummary(bad));}
});
