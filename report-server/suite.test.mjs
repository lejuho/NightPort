import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {Readable} from 'node:stream';
import {once} from 'node:events';
import {createSession,sha} from './server.mjs';
import {validateManifest} from './manifest-validation.mjs';
import {watchSessionReport} from './session-report.mjs';

async function harness(t,ttlMs=60000,compare=false,multi=false,sequential=false) {
  const root=await mkdtemp(path.join(os.tmpdir(),'nightport-suite-'));const fixture=path.join(root,'fixture');await mkdir(fixture);
  for(const p of ['c.js','p','v','z'])await writeFile(path.join(fixture,p),p);
  const cases=[{id:'normal',expect:{outcome:'prove'}},
    {id:'reject',expect:{outcome:'reject',stage:'execute',code:'NIGHTPORT_EXPECTED'}},
    {id:'after',expect:{outcome:'prove'}}].map(c=>({...c,circuit:'check',args:[],witnesses:{}}));
  const m={schema:2,compatibility:{compactc:'0.31.0',compactRuntime:'0.16.0',kuira:'0.1.0-alpha05'},
    contract:{name:'suite',js:'c.js',circuits:[{name:'check',prover:'p',verifier:'v',zkir:'z'}]},
    environment:{networkId:'undeployed',contractAddress:'11'.repeat(32),coinPublicKeyHex:'00'.repeat(32),blockTimeSecs:1796643283,constructorArgs:[],initialPrivateState:'{}'},cases};
  if(multi) {
    m.contract.circuits.push({name:'add',prover:'p2',verifier:'v2',zkir:'z2'});
    for(const f of ['p2','v2','z2'])await writeFile(path.join(fixture,f),f);
    m.cases[2].circuit='add';
  }
  if(sequential){m.scenario={mode:'sequential-v1',fields:['round']};m.cases=m.cases.map((c,i)=>({...c,expect:{outcome:'prove'},ledgerAfter:{round:String(i+1)}}));compare=true;}
  if(compare)m.executionComparison={mode:'proof-data-v1'};
  const manifestPath=path.join(fixture,'manifest.json');await writeFile(manifestPath,JSON.stringify(m));
  const inputs=[];
  const native=async(_,input,snapshot,output)=>{
    inputs.push(input);
    const idx=JSON.parse(await readFile(path.join(input,'bundle-index.json'),'utf8'));
    assert.equal(idx.cases.length,1);
    const report={adapterVersion:5,contractName:'suite',circuitId:idx.cases[0].circuit,status:'PASS',independentlyVerified:true,scope:'single-contract-call-proof-only',
      transactionSha256:sha(Buffer.from(await readFile(path.join(input,'proven.tx.hex'),'utf8'),'hex')),
      bundleIndexSha256:sha(await readFile(path.join(input,'bundle-index.json'))),verifierKeySha256:sha(await readFile(path.join(snapshot,idx.contract.circuits.find(c=>c.name===idx.cases[0].circuit).verifier))),verifyMs:1,
      negativeControls:{zeroProof:'REJECTED',changedProof:'REJECTED',changedAddress:'REJECTED'}};
    await writeFile(output,JSON.stringify(report));return {code:0};
  };
  const session=await createSession({manifestPath,reportsDir:path.join(root,'reports'),native,reference:async fixture=>{const m=JSON.parse(await readFile(path.join(fixture,'manifest.json'),'utf8'));assert.equal(m.executionComparison.mode,'proof-data-v1');if(m.scenario)return {steps:m.cases.map((c,i)=>({outcome:'success',proofData:{input:[],output:[],public_transcript:[],private_transcript_outputs:[]},ledger:{before:{round:String(i)},after:{round:String(i+1)}}}))};return m.cases[0].expect.outcome==='reject'?{outcome:'error',errorCode:'NIGHTPORT_EXPECTED'}:{outcome:'success',proofData:{input:[],output:[],public_transcript:[],private_transcript_outputs:[]}};},executable:'mock',ttlMs,log(){}});
  const memory=process.env.NIGHTPORT_TEST_IN_MEMORY==='1';
  if(!memory){session.server.listen(0,'127.0.0.1');await once(session.server,'listening');}
  const origin=`http://127.0.0.1:${memory?8787:session.server.address().port}`;
  const request=async(route,body)=>{
    if(!memory){const r=await fetch(origin+route,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});return {status:r.status,bytes:Buffer.from(await r.arrayBuffer())};}
    const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);req.url=route;req.method=body?'POST':'GET';req.headers={'content-type':'application/json'};
    let status,bytes;const res={headersSent:false,destroyed:false,writeHead(c){status=c;this.headersSent=true;},end(b){bytes=Buffer.from(b??'');}};
    await session.handleRequest(req,res);return {status,bytes};
  };
  if(ttlMs>0)assert.equal((await request(session.prefix+'/start',{clientRunId:'11111111-1111-4111-8111-111111111111'})).status,200);
  t.after(async()=>{await session.waitForWork();if(!memory){session.server.closeAllConnections();await new Promise(r=>session.server.close(r));}await rm(root,{recursive:true,force:true});});
  return {session,m,inputs,request,json:async(route,body)=>JSON.parse((await request(route,body)).bytes)};
}
test('suite completes isolated proof/rejection/proof cases and persists aggregate',async t=>{
  const h=await harness(t);const parent=await h.json(h.session.prefix+'/bundle');
  const output=[];
  const reporter=watchSessionReport(h.session,{intervalMs:100000,log:l=>output.push(l),onFailure:()=>assert.fail('Unexpected report failure')});
  try {
  assert.equal((await h.request(h.session.prefix+'/start',{clientRunId:'11111111-1111-4111-8111-111111111111'})).status,200);
  assert.equal((await h.request(h.session.prefix+'/start',{clientRunId:'22222222-2222-4222-8222-222222222222'})).status,409);
  assert.equal(sha((await h.request(h.session.prefix+'/bundle')).bytes),h.session.bundleHash);
  assert.equal((await h.json(h.session.prefix+'/summary')).status,'INCOMPLETE');
  for(let i=0;i<3;i++){
    const c=parent.suite.cases[i];const response=await h.request(c.basePath+'/bundle');
    assert.equal(sha(response.bytes),c.bundleHash);const idx=JSON.parse(response.bytes);
    assert.deepEqual(idx.cases,[parent.cases[i]]);
    const body={bundleHash:c.bundleHash,caseId:c.caseId,...(i===1?{kind:'execution-observation',observation:{outcome:'error',stage:'execute',errorType:'CircuitExecutionException',errorCode:'NIGHTPORT_EXPECTED'}}:{transactionHex:'aabb'})};
    const accepted=await h.json(c.basePath+'/reports',body);assert.ok(accepted.runId);
    assert.equal((await h.json(c.basePath+'/reports',body)).runId,accepted.runId);
    await h.session.waitForWork();
    const s=await h.json(h.session.prefix+'/summary');assert.equal(s.passed,i+1);assert.equal(s.pending,2-i);
  }
  const saved=JSON.parse(await readFile(path.join(h.session.sessionDir,'summary.json'),'utf8'));
  assert.equal(saved.status,'PASS');assert.equal(saved.independentlyVerifiedProofs,2);
  assert.equal(h.inputs.length,2);assert.notEqual(h.inputs[0],h.inputs[1]);
  for(const c of saved.cases)assert.equal(JSON.parse(await readFile(path.join(h.session.sessionDir,c.resultPath),'utf8')).caseId,c.caseId);
  await reporter.tick();assert.match(output[0],/PASS — Session result/);assert.match(output[0],/2 independent proofs/);
  assert.match(output[0],/EXPECTED REJECTION/);
  // The reporter must not close the HTTP server before the phone reads its result.
  assert.equal((await h.json(h.session.prefix+'/summary')).status,'PASS');
  }finally{await reporter.stop();}
});
test('cross-case uploads rejected and unexpected rejection cannot produce suite PASS',async t=>{
  const h=await harness(t);const parent=await h.json(h.session.prefix+'/bundle');const [a,b]=parent.suite.cases;
  assert.equal((await h.request(b.basePath+'/reports',{bundleHash:a.bundleHash,caseId:a.caseId,transactionHex:'ff'})).status,400);
  await h.json(b.basePath+'/reports',{bundleHash:b.bundleHash,caseId:b.caseId,kind:'execution-observation',observation:{outcome:'success',stage:'execute'}});
  let s=await h.json(h.session.prefix+'/summary');assert.equal(s.status,'INCOMPLETE');assert.equal(s.failed,1);
  for(const c of [a,parent.suite.cases[2]]){await h.json(c.basePath+'/reports',{bundleHash:c.bundleHash,caseId:c.caseId,transactionHex:'ff'});await h.session.waitForWork();}
  s=await h.json(h.session.prefix+'/summary');assert.equal(s.status,'FAIL');assert.equal(s.pending,0);
});
test('suite expiry applies to parent and child; duplicate cases rejected',async t=>{
  const h=await harness(t,-1);assert.equal((await h.request(h.session.prefix+'/bundle')).status,410);
  const saved=JSON.parse(await readFile(path.join(h.session.sessionDir,'bundle-index.json'),'utf8'));
  assert.equal((await h.request(saved.suite.cases[0].basePath+'/bundle')).status,410);
  const duplicate=structuredClone(h.m);duplicate.cases[1].id=duplicate.cases[0].id;assert.throws(()=>validateManifest(duplicate));
  const many=structuredClone(h.m);many.cases=Array.from({length:17},(_,i)=>({...h.m.cases[0],id:String(i)}));assert.throws(()=>validateManifest(many));
});

test('suite propagates comparison requirement and aggregates matches',async t=>{
 const h=await harness(t,60000,true);const parent=await h.json(h.session.prefix+'/bundle');
 assert.equal(parent.executionComparison.mode,'proof-data-v1');
 for(let i=0;i<3;i++){
  const c=parent.suite.cases[i];const body={bundleHash:c.bundleHash,caseId:c.caseId,...(i===1?{kind:'execution-observation',observation:{outcome:'error',stage:'execute',errorType:'CircuitExecutionException',errorCode:'NIGHTPORT_EXPECTED'}}:{transactionHex:'aabb',execution:{outcome:'success',proofData:{input:[],output:[],public_transcript:[],private_transcript_outputs:[]}}})};
  await h.json(c.basePath+'/reports',body);await h.session.waitForWork();
 }
 const summary=await h.json(h.session.prefix+'/summary');assert.equal(summary.status,'PASS');assert.equal(summary.executionMatches,3);
});

test('multi-circuit suite selects per-case verifier and retains full artifact list',async t=>{
 const h=await harness(t,60000,false,true),parent=await h.json(h.session.prefix+'/bundle');
 for(const i of [0,2]) {
  const c=parent.suite.cases[i],idx=await h.json(c.basePath+'/bundle');
  assert.equal(idx.contract.circuits.length,2);assert.equal(idx.files.length,7);
  await h.json(c.basePath+'/reports',{bundleHash:c.bundleHash,caseId:c.caseId,transactionHex:'aabb'});
  await h.session.waitForWork();
 }
 const summary=await h.json(h.session.prefix+'/summary');
 assert.equal(summary.cases[0].status,'PASS');assert.equal(summary.cases[0].circuitId,'check');
 assert.equal(summary.cases[2].status,'PASS');assert.equal(summary.cases[2].circuitId,'add');
 const unknown=structuredClone(h.m);unknown.cases[0].circuit='absent';assert.throws(()=>validateManifest(unknown));
 const duplicate=structuredClone(h.m);duplicate.contract.circuits[1].name='check';assert.throws(()=>validateManifest(duplicate));
});

test('sequential suite blocks out-of-order and failed predecessors, compares carried ledger',async t=>{
 const h=await harness(t,60000,true,false,true),parent=await h.json(h.session.prefix+'/bundle');
 assert.equal(parent.suite.isolation,'sequential-state');
 const [a,b,c]=parent.suite.cases;
 const body=x=>({bundleHash:x.bundleHash,caseId:x.caseId,transactionHex:'aabb',execution:{outcome:'success',proofData:{input:[],output:[],public_transcript:[],private_transcript_outputs:[]},ledger:{before:{round:'0'},after:{round:'1'}}}});
 assert.equal((await h.request(b.basePath+'/reports',body(b))).status,409);
 await h.request(a.basePath+'/reports',body(a));await h.session.waitForWork();
 assert.equal((await h.json(h.session.prefix+'/summary')).cases[0].status,'PASS');
 await h.request(b.basePath+'/reports',body(b));await h.session.waitForWork();
 const summary=await h.json(h.session.prefix+'/summary');assert.equal(summary.cases[1].status,'FAIL');
 assert.equal((await h.request(c.basePath+'/reports',body(c))).status,409);
});
