import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {diagnose,diagnosticsCli} from './diagnostics.mjs';
const session='11111111-1111-1111-1111-111111111111';
async function fixture(t) {const reports=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-diagnostic-'));t.after(()=>fs.rm(reports,{recursive:true,force:true}));const root=path.join(reports,session);await fs.mkdir(root);return {reports,session,root};}
const put=(root,name,value)=>fs.writeFile(path.join(root,name),JSON.stringify(value));
test('safe fields only; expected rejection is not a proof; errors opt in',async t=>{
 const o=await fixture(t);await put(o.root,'result.json',{status:'PASS',reason:'EXPECTED_REJECTION_MATCHED',verificationKind:'device-execution-observation',observed:{stage:'execute',errorCode:'NIGHTPORT_REJECT',message:'RAW_SECRET'},executionComparison:{status:'MATCH',private:'PRIVATE_SECRET'},ledger:{value:'LEDGER_SECRET'},error:'ERROR_SECRET',proofData:'PROOF_SECRET'});
 await put(o.root,'bundle-index.json',{token:'TOKEN_SECRET',witness:'WITNESS_SECRET'});
 await put(o.root,'device-report.json',{measurement:{model:'Test',installationId:'INSTALL_SECRET'},execution:{private:'DEVICE_SECRET'}});
 const d=await diagnose(o);assert.equal(d.cases[0].category,'EXPECTED_REJECTION');assert.equal(d.cases[0].independentlyVerified,false);assert.equal(d.preflight.status,'NOT_CHECKED');assert(!JSON.stringify(d).includes('_SECRET'));
 const raw=await diagnose({...o,includeErrorText:true});assert(JSON.stringify(raw).includes('ERROR_SECRET'));assert(!JSON.stringify(raw).includes('WITNESS_SECRET'));
});
test('proof PASS can still have comparison/assertion failure',async t=>{const o=await fixture(t);await put(o.root,'result.json',{status:'FAIL',independentlyVerified:true,executionComparison:{status:'MISMATCH'},assertions:{status:'FAIL',checks:[{path:'SECRET_PATH',expected:'SECRET_VALUE',status:'FAIL',pcMatch:true,deviceMatch:false}]}});const d=await diagnose(o);assert.equal(d.cases[0].category,'EXECUTION_MISMATCH');assert.equal(d.cases[0].independentlyVerified,true);assert.equal(d.cases[0].assertionChecks[0].deviceMatch,false);assert(!JSON.stringify(d).includes('SECRET'));});
test('missing and malformed reports are explicit',async t=>{const o=await fixture(t);await fs.writeFile(path.join(o.root,'summary.json'),'{');const d=await diagnose(o);assert.equal(d.inventory[0].status,'INVALID_JSON');assert.equal(d.cases[0].category,'REPORT_UNAVAILABLE');});
test('reject traversal and do not follow outside report symlinks',async t=>{const o=await fixture(t);await assert.rejects(diagnose({...o,session:'../outside'}));await put(o.root,'summary.json',{cases:[{resultPath:'../../secret.json'}]});const d=await diagnose(o);assert(d.inventory.some(x=>x.status==='UNSAFE_OR_MISSING_PATH'));try{await fs.symlink(o.reports,path.join(o.root,'bundle-index.json'),'junction');}catch(e){if(e.code==='EPERM'){t.diagnostic('Symlink creation unavailable; traversal check passed, symlink check not run');return;}throw e;}const e=await diagnose(o);assert(e.inventory.some(x=>x.status==='UNSAFE_PATH'));});
test('bounded reads and output cannot overwrite',async t=>{const o=await fixture(t);await fs.writeFile(path.join(o.root,'result.json'),' '.repeat(8*1024*1024+1));assert((await diagnose(o)).inventory.some(x=>x.status==='OVERSIZED_OR_NOT_FILE'));const out=path.join(o.reports,'out.json');await fs.writeFile(out,'keep');await assert.rejects(diagnosticsCli(['diagnose','--reports',o.reports,'--session',session,'--out',out]),{code:'EEXIST'});assert.equal(await fs.readFile(out,'utf8'),'keep');});

test('APK hashes preserve base/split arrays and legacy scalars; invalid data stays unknown',async t=>{
 const o=await fixture(t),a='a'.repeat(64),b='B'.repeat(64);
 await put(o.root,'result.json',{status:'PASS'});
 for(const [input,expected] of [[[a,b],[a,b.toLowerCase()]],[a,[a]],[[],null],[undefined,null],[[a,'secret'],null],[{},null]]){
  const measurement={apkSha256:input};
  await put(o.root,'device-preflight.json',{status:'READY_FOR_EXECUTION',measurement});
  await put(o.root,'device-report.json',{measurement});
  const d=await diagnose(o);
  assert.deepEqual(d.preflight.environment.apkSha256,expected);
  assert.deepEqual(d.cases[0].environment.apkSha256,expected);
 }
});
