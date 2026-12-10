import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {requirements,evaluatePreflight,preflightRequest} from './device-preflight.mjs';
const index={compatibility:{compactc:'0.31.0',compactRuntime:'0.16.0',kuira:'0.1.0-alpha05'},environment:{constructorArgs:[],initialPrivateState:{}},cases:[{expect:{outcome:'prove',result:{}}},{expect:{outcome:'reject'}}],scenario:{mode:'sequential-v2'},witnessModule:{format:'portable-js-v1'}};
const body=()=>({bundleHash:'hash',capabilities:{schema:1,compatibility:index.compatibility,features:requirements(index).features}});
test('requirements include configured initialization, suite, state, witnesses and assertions',()=>{
 const features=requirements(index).features;for(const f of ['typed-initialization-v1','suite-v1','sequential-v2','portable-witness-v1','assertions-v1'])assert.ok(features.includes(f));
 const r=evaluatePreflight(index,'hash',body());assert.equal(r.status,'READY_FOR_EXECUTION');assert.equal(r.proofVerification,'NOT_RUN');
});
test('missing features, wrong versions/hash and absent capability declarations are blocked',()=>{
 for(const mutate of [b=>b.capabilities.features=[],b=>b.capabilities.compatibility={},b=>b.bundleHash='other',b=>delete b.capabilities]){
  const b=body();mutate(b);const r=evaluatePreflight(index,'hash',b);assert.equal(r.status,'BLOCKED');assert.ok(r.errors.length);
 }
});
test('single and suite session HTTP handlers expose preflight before execution',async t=>{
 const {createSession}=await import('./server.mjs');
 for(const count of [1,2]){
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'preflight-route-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const fixture=path.join(root,'fixture');await fs.mkdir(fixture);
  for(const name of ['c.js','p','v','z'])await fs.writeFile(path.join(fixture,name),name);
  const m={schema:2,compatibility:index.compatibility,contract:{name:'demo',js:'c.js',circuits:[{name:'run',prover:'p',verifier:'v',zkir:'z'}]},environment:{networkId:'undeployed',contractAddress:'11'.repeat(32),coinPublicKeyHex:'00'.repeat(32),blockTimeSecs:1788000600,constructorArgs:[],initialPrivateState:'{}'},cases:Array.from({length:count},(_,i)=>({id:'case'+i,circuit:'run',args:[],witnesses:{},expect:{outcome:'prove'}}))};
  const manifest=path.join(fixture,'manifest.json');await fs.writeFile(manifest,JSON.stringify(m));
  const session=await createSession({manifestPath:manifest,reportsDir:path.join(root,'reports'),executable:'unused',native:()=>{throw Error('Must not prove in preflight');},log:()=>{}});
  t.after(()=>session.waitForWork());
  const payload={bundleHash:session.bundleHash,capabilities:{schema:1,compatibility:m.compatibility,features:requirements(m).features}};
  const req=Object.assign(Readable.from([Buffer.from(JSON.stringify(payload))]),{url:session.prefix+'/preflight',method:'POST',headers:{'content-type':'application/json'}});
  let code,body;const res={headersSent:false,writeHead(c){code=c;this.headersSent=true;},end(b){body=JSON.parse(b);}};
  await session.handleRequest(req,res);assert.equal(code,200);assert.equal(body.status,'READY_FOR_EXECUTION');
  assert.equal(JSON.parse(await fs.readFile(path.join(session.sessionDir,'device-preflight.json'),'utf8')).status,'READY_FOR_EXECUTION');
 }
});
test('bounded preflight persists diagnostics and never creates a proof result',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'preflight-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const request=text=>Object.assign(Readable.from([Buffer.from(text)]),{headers:{'content-type':'application/json'}});
 const r=await preflightRequest(request(JSON.stringify(body())),index,'hash',dir);assert.equal(r.body.status,'READY_FOR_EXECUTION');
 assert.deepEqual(await fs.readdir(dir),['device-preflight.json']);
 assert.equal((await preflightRequest(request('bad JSON'),index,'hash',dir)).code,400);
 assert.equal((await preflightRequest(request('x'.repeat(16385)),index,'hash',dir)).code,413);
});
