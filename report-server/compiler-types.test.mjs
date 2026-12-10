import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {compilerInfo,typeShape,witnessSupport,validateCompilerWitnesses,validateCompilerArguments} from './compiler-types.mjs';
import {inspectManaged,initTests,packProject} from './project-cli.mjs';
const b={'type-name':'Bytes',length:4};
const struct={'type-name':'Struct',elements:[{name:'leaf',type:b},{name:'flags',type:{'type-name':'Vector',length:2,type:{'type-name':'Boolean'}}}]};
const witness={name:'path',arguments:[],'result type':struct};
const value={kind:'struct',fields:{leaf:{kind:'bytes',hex:'0001feff'},flags:{kind:'array',items:[{kind:'boolean',value:true},{kind:'boolean',value:false}]}}};
test('typed struct/vector/bytes witnesses share runner validation',()=>{
 const info={witnesses:[witness]},t={args:[],witnesses:{path:{kind:'typed',value}}};validateCompilerWitnesses(info,t);
 assert.deepEqual(witnessSupport(witness).kinds,['typed','module']);
 for(const mutate of [t=>t.witnesses.path.value.fields.leaf.hex='00',t=>t.witnesses.path.value.fields.flags.items.pop(),t=>t.witnesses.path.value.fields.extra={kind:'boolean',value:true},t=>t.witnesses.path={kind:'counter-uint8',field:'n'}]){const bad=structuredClone(t);mutate(bad);assert.throws(()=>validateCompilerWitnesses(info,bad));}
});
test('unsupported callbacks, arbitrary types and unsafe field names fail closed',()=>{
 for(const w of [{...witness,name:'__nightport_crypto'},{...witness,arguments:[{}]},{...witness,'result type':{'type-name':'Unknown'}}])assert.throws(()=>witnessSupport(w));
 assert.throws(()=>typeShape({'type-name':'Struct',elements:[{name:'__proto__',type:b}]}));
});
test('legacy Uint8 counters and constants remain supported',()=>{
 const w={name:'counter',arguments:[],'result type':{'type-name':'Uint',maxval:255}};
 for(const spec of [{kind:'uint8',value:'4'},{kind:'counter-uint8',field:'calls'},{kind:'typed',value:{kind:'uint64',value:'255'}}])validateCompilerWitnesses({witnesses:[w]},{witnesses:{counter:spec}});
 assert.throws(()=>validateCompilerWitnesses({witnesses:[w]},{witnesses:{counter:{kind:'typed',value:{kind:'uint64',value:'256'}}}}));
});
test('compiler Uint64 bounds survive JSON parsing exactly',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-bounds-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const file=path.join(dir,'info.json');
 await fs.writeFile(file,'{"maxval":18446744073709551615,"type-name":"Uint"}');const info=await compilerInfo(file);
 assert.equal(info.maxval,'18446744073709551615');assert.equal(typeShape(info).max,info.maxval);
 validateCompilerArguments({arguments:[{name:'n',type:info}]},{args:[{kind:'uint64',value:info.maxval}],witnesses:{}});
});
test('metadata-aware argument check enforces exact bytes and bounded uint',()=>{
 assert.throws(()=>validateCompilerArguments({arguments:[{name:'n',type:{'type-name':'Uint',maxval:15}}]},{args:[{kind:'uint64',value:'16'}],witnesses:{}}));
 assert.throws(()=>validateCompilerArguments({arguments:[{name:'leaf',type:b}]},{args:[{kind:'bytes',hex:'00'}],witnesses:{}}));
});
test('external directory: inspect/init/edit/pack supports nested typed witnesses without source changes',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'nightport typed external '));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const managed=path.join(root,'contract build'),tests=path.join(root,'my tests.json'),out=path.join(root,'phone bundle');
 for(const d of ['compiler','contract','keys','zkir'])await fs.mkdir(path.join(managed,d),{recursive:true});
 const info={'compiler-version':'0.31.0','runtime-version':'0.16.0',circuits:[{name:'verify',pure:false,proof:true,arguments:[]}],witnesses:[witness],contracts:[]};
 await fs.writeFile(path.join(managed,'compiler/contract-info.json'),JSON.stringify(info));
 await fs.writeFile(path.join(managed,'contract/index.js'),"import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';\n__compactRuntime.checkRuntimeVersion('0.16.0');\nexport class Contract {}\n");
 for(const f of ['keys/verify.prover','keys/verify.verifier','zkir/verify.bzkir'])await fs.writeFile(path.join(managed,f),'test-artifact-not-a-proof');
 const inspection=await inspectManaged(managed);assert.equal(inspection.supportedWitnesses[0].valueShape.kind,'struct');
 await initTests({managed,tests,name:'external'});const draft=JSON.parse(await fs.readFile(tests,'utf8'));
 assert.equal(draft.cases[0].witnesses.path.kind,'TODO');assert.equal(draft.cases[0].witnesses.path.valueShape.fields.leaf.bytes,4);
 await assert.rejects(packProject({managed,tests,out}));await assert.rejects(fs.access(out));
 draft.cases[0].witnesses.path={kind:'typed',value};await fs.writeFile(tests,JSON.stringify(draft));
 const packed=await packProject({managed,tests,out});assert.equal(packed.cases,1);
 assert.equal(await fs.readFile(path.join(out,'keys/verify.verifier'),'utf8'),'test-artifact-not-a-proof');
});
