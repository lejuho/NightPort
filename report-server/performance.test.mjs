import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fingerprint,environmentKey,stats,compareSessions,readSession} from './performance.mjs';
const metadata={schema:1,installationId:'installation-a',manufacturer:'Samsung',model:'phone',androidApi:34,androidRelease:'14',osBuild:'build',abis:['arm64-v8a'],packageName:'test',versionCode:'1',versionName:'1',apkSha256:['a'.repeat(64)],runnerVersion:'bundle-runner/6',compactRuntime:'0.16.0',kuira:'0.1.0-alpha05',thermalStatus:0,powerSave:false};
function run(id,fp='bundle-a',time=100,m=metadata){return {session:id,status:'PASS',bundleFingerprint:fp,cases:[{caseId:'post',circuitId:'post',sampleEligible:true,executeMs:10,proveMs:time,environmentKey:environmentKey(m),measurement:m}]};}
test('fingerprint excludes only session suite transport data, preserves semantic inputs',()=>{
 const a={cases:[{args:[1]}],files:[{sha256:'abc'}],environment:{blockTimeSecs:1},suite:{token:'old'}};
 assert.equal(fingerprint(a),fingerprint({...a,suite:{token:'new'}}));
 assert.notEqual(fingerprint(a),fingerprint({...a,cases:[{args:[2]}]}));
 assert.notEqual(fingerprint(a),fingerprint({...a,files:[{sha256:'changed'}]}));
});
test('repeat and changed bundle classifications with median/p95 and explicit groups',()=>{
 const a=[run('a'),run('b','bundle-a',200),run('c','bundle-a',300)],b=[run('d','bundle-a',200)];
 const r=compareSessions(a,b);assert.equal(r.mode,'SAME_BUNDLE_REPEAT');assert.equal(r.cases[0].proveMs.baseline.median,200);assert.equal(r.cases[0].proveMs.medianDeltaMs,0);
 assert.equal(compareSessions(a,[run('e','bundle-b',400)]).mode,'CHANGED_BUNDLE_COMPARISON');
 assert.deepEqual(stats([4,1,2,3]),{n:4,min:1,median:2.5,p95:4,max:4});
 assert.equal(compareSessions([run('x','a',0)],[run('y','a',2)]).cases[0].proveMs.medianDeltaPercent,null);
});
test('duplicate, overlap, incomplete and mixed-bundle groups cannot inflate samples',()=>{
 for(const [a,b] of [[[run('a'),run('a')],[run('b')]],[[run('a')],[run('a')]],[[{...run('a'),status:'INCOMPLETE'}],[run('b')]],[[run('a'),run('b','different')],[run('c')]]])assert.throws(()=>compareSessions(a,b));
});
test('missing metadata, APK/runtime/device changes and invalid timing block comparison',()=>{
 for(const m of [null,{...metadata,apkSha256:['b'.repeat(64)]},{...metadata,installationId:'other'},{...metadata,compactRuntime:'0.21.0'}])assert.throws(()=>compareSessions([run('a')],[run('b','bundle-a',100,m)]));
 for(const value of [null,-1,NaN,'100'])assert.throws(()=>compareSessions([run('a')],[run('b','bundle-a',value)]));
});
test('expected rejections are excluded, not counted as zero proving time',()=>{
 const a=run('a'),b=run('b');for(const s of [a,b])s.cases.push({caseId:'reject',circuitId:'post',sampleEligible:false});
 const r=compareSessions([a],[b]);assert.equal(r.cases.length,1);assert.deepEqual(r.excludedCases.baseline,['reject']);
 b.cases[0].caseId='different';assert.throws(()=>compareSessions([a],[b]),/case IDs/);
});
test('thermal/charging observations remain visible without changing identity',()=>{
 const changed={...metadata,thermalStatus:3,powerSave:true,plugged:1};assert.equal(environmentKey(changed),environmentKey(metadata));
 const r=compareSessions([run('a')],[run('b','bundle-a',100,changed)]);assert.equal(r.conditions[1].cases[0].thermalStatus,3);
});
test('reader loads real report structure and exposes legacy metadata as missing',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'history-test-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const id='11111111-1111-1111-1111-111111111111',dir=path.join(root,id);await fs.mkdir(path.join(dir,'cases','case'),{recursive:true});
 await fs.writeFile(path.join(dir,'summary.json'),JSON.stringify({contract:'demo',status:'PASS',bundleHash:'transport',cases:[{caseId:'post',circuitId:'post',status:'PASS',independentlyVerified:true,executionComparison:'MATCH',assertions:'PASS',resultPath:'cases/case/result.json'}]}));
 await fs.writeFile(path.join(dir,'bundle-index.json'),JSON.stringify({cases:[],suite:{base:'token'}}));
 const file=path.join(dir,'cases/case/device-report.json');await fs.writeFile(file,JSON.stringify({device:{executeMs:12,proveMs:55}}));
 const old=await readSession(root,id);assert.equal(old.cases[0].proveMs,55);assert.equal(old.cases[0].environmentKey,null);
 await fs.writeFile(file,JSON.stringify({device:{executeMs:12,proveMs:55},measurement:metadata}));assert.ok((await readSession(root,id)).cases[0].environmentKey);
 await assert.rejects(readSession(root,'../escape'));
});
