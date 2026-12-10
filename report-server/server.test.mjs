import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { Readable } from 'node:stream';
import { createSession, sha } from './server.mjs';

// 전송/판정 테스트 전용 대역입니다. 암호학적 검증을 수행한 테스트가 아닙니다.
async function harness(t, mode = 'pass', ttlMs = 60_000, contractName = 'counter', entry = 'increment', expectation = { outcome: 'prove' }, comparison = null) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'nightport-api-'));
  const fixture = path.join(root, 'fixture'); await mkdir(fixture);
  for (const name of ['contract.js', 'p', 'v', 'z']) await writeFile(path.join(fixture, name), name);
  const manifest = { schema: 2, compatibility: { compactc: '0.31.0', compactRuntime: '0.16.0', kuira: '0.1.0-alpha05' },
    contract: { name: contractName, js: 'contract.js', circuits: [{ name: entry, prover: 'p', verifier: 'v', zkir: 'z' }] },
    environment: { networkId: 'undeployed', contractAddress: '11'.repeat(32), coinPublicKeyHex: '00'.repeat(32), blockTimeSecs: 1796643283, constructorArgs: [], initialPrivateState: '{}' }, cases: [{ id: 'normal', circuit: entry, args: [], witnesses: {}, expect: expectation } ] };
  if (comparison) manifest.executionComparison={mode:'proof-data-v1'};
  const manifestPath = path.join(fixture, 'manifest.json'); await writeFile(manifestPath, JSON.stringify(manifest));
  let executions = 0;
  const native = async (_, input, snapshot, output) => {
    executions++;
    const raw = Buffer.from(await readFile(path.join(input, 'proven.tx.hex'), 'utf8'), 'hex');
    const report = { adapterVersion: 5, contractName, circuitId: entry, status: 'PASS', independentlyVerified: true, scope: 'single-contract-call-proof-only',
      transactionSha256: sha(raw), bundleIndexSha256: sha(await readFile(path.join(input, 'bundle-index.json'))),
      verifierKeySha256: sha(await readFile(path.join(snapshot, 'v'))), verifyMs: 1,
      negativeControls: { zeroProof: 'REJECTED', changedProof: 'REJECTED', changedAddress: 'REJECTED' } };
    if (mode === 'wrong-entry') report.circuitId = 'wrong';
    if (mode === 'wrong-hash') report.transactionSha256 = '0'.repeat(64);
    if (mode === 'missing-control') delete report.negativeControls.changedProof;
    await writeFile(output, JSON.stringify(report));
    return { code: mode === 'nonzero' ? 1 : 0 };
  };
  const session = await createSession({ manifestPath, executable: 'test-double', reportsDir: path.join(root, 'reports'), native, reference: async()=>comparison, ttlMs, log() {} });
  const memoryOnly = process.env.NIGHTPORT_TEST_IN_MEMORY === '1';
  if (!memoryOnly) { session.server.listen(0, '127.0.0.1'); await once(session.server, 'listening'); }
  const origin = `http://127.0.0.1:${memoryOnly ? 8787 : session.server.address().port}`, base = origin + session.prefix;
  const request = memoryOnly ? async (url, options = {}) => {
    const req = Readable.from(options.body ? [Buffer.from(options.body)] : []);
    req.url = new URL(url).pathname; req.method = options.method ?? 'GET';
    req.headers = Object.fromEntries(Object.entries(options.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    let status, bytes;
    const res = { headersSent: false, destroyed: false,
      writeHead(code) { status = code; this.headersSent = true; },
      end(data) { bytes = Buffer.from(data ?? ''); } };
    await session.handleRequest(req, res);
    return { status, json: async () => JSON.parse(bytes), text: async () => bytes.toString(), arrayBuffer: async () => bytes };
  } : fetch;
  t.after(async () => { await session.waitForWork(); if (!memoryOnly) { session.server.closeAllConnections(); await new Promise(r => session.server.close(r)); } await rm(root, { recursive: true, force: true }); });
  const body = { caseId: 'normal', bundleHash: session.bundleHash, transactionHex: 'aabbcc', device: { independentlyVerified: true } };
  const post = data => request(base + '/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return { root, fixture, session, origin, base, body, post, fetch: request, executions: () => executions };
}
test('session authorization, immutable bundle, mismatch rejection', async t => {
  const h = await harness(t);
  assert.equal((await h.fetch(h.origin + '/s/wrong/bundle')).status, 401);
  const bundleResponse = await h.fetch(h.base + '/bundle');
  assert.equal(sha(Buffer.from(await bundleResponse.arrayBuffer())), h.session.bundleHash);
  await writeFile(path.join(h.fixture, 'contract.js'), 'changed on PC after session');
  assert.equal(await (await h.fetch(h.base + '/files/contract.js')).text(), 'contract.js');
  assert.equal((await h.post({ ...h.body, bundleHash: 'bad' })).status, 400);
  assert.equal((await h.post({ ...h.body, transactionHex: 'xyz' })).status, 400);
  assert.equal(h.executions(), 0);
});
test('upload, verification, polling and idempotent retry', async t => {
  const h = await harness(t);
  const response = await h.post(h.body); assert.equal(response.status, 202);
  const { runId } = await response.json(); await h.session.waitForWork();
  const result = await (await h.fetch(h.base + '/runs/' + runId)).json();
  assert.equal(result.status, 'PASS'); assert.equal(result.independentlyVerified, true);
  const retry = await h.post(h.body); assert.equal((await retry.json()).runId, runId);
  assert.equal(h.executions(), 1);
  assert.equal((await h.post({ ...h.body, transactionHex: 'ff' })).status, 409);
  const saved = JSON.parse(await readFile(path.join(h.session.sessionDir, 'result.json'), 'utf8'));
  assert.equal(saved.runId, runId);
});
for (const mode of ['wrong-hash', 'missing-control', 'nonzero', 'wrong-entry']) {
  test(`fail closed: ${mode}, despite device PASS claim`, async t => {
    const h = await harness(t, mode);
    const { runId } = await (await h.post(h.body)).json(); await h.session.waitForWork();
    const result = await (await h.fetch(h.base + '/runs/' + runId)).json();
    assert.equal(result.status, 'FAIL'); assert.equal(result.independentlyVerified, false);
  });
}
test('expired session rejects requests', async t => {
  const h = await harness(t, 'pass', -1);
  assert.equal((await h.fetch(h.base + '/bundle')).status, 410);
  assert.equal((await h.post(h.body)).status, 410);
  assert.equal(h.executions(), 0);
});

test('second contract and isolated sessions reject cross-bundle upload', async t => {
 const a = await harness(t);
 const b = await harness(t, 'pass', 60000, 'paired-counter', 'advance');
 assert.notEqual(a.session.bundleHash, b.session.bundleHash);
 assert.equal((await b.post(a.body)).status, 400);
 const { runId } = await (await b.post(b.body)).json(); await b.session.waitForWork();
 const result = await (await b.fetch(b.base + '/runs/' + runId)).json();
 assert.equal(result.status, 'PASS'); assert.equal(result.report.circuitId, 'advance');
 assert.equal(result.contractName, 'paired-counter'); assert.equal(a.executions(), 0);
});

test('rejection receipt persists, retries once, rejects conflicting result, no native invocation', async t => {
 const h=await harness(t,'pass',60000,'counter','increment',{outcome:'reject',stage:'execute',code:'NIGHTPORT_SECRET_MISMATCH'});
 assert.equal((await h.post(h.body)).status,400);
 const body={kind:'execution-observation',caseId:h.body.caseId,bundleHash:h.body.bundleHash,observation:{outcome:'error',stage:'execute',errorType:'CircuitExecutionException',errorCode:'NIGHTPORT_SECRET_MISMATCH'}};
 const res=await h.post(body);assert.equal(res.status,202);const {runId}=await res.json();
 const result=await (await h.fetch(h.base+'/runs/'+runId)).json();
 assert.equal(result.status,'PASS');assert.equal(result.independentlyVerified,false);assert.equal(result.trust,'device-reported');assert.equal(h.executions(),0);
 const retry=await h.post(body);assert.equal((await retry.json()).runId,runId);
 assert.equal((await h.post({...body,observation:{...body.observation,errorCode:'NIGHTPORT_AMOUNT_RANGE'}})).status,409);
 const stored=JSON.parse(await readFile(path.join(h.session.sessionDir,'result.json'),'utf8'));assert.deepEqual(stored,result);
});
test('unexpected execution error in prove case is recorded FAIL without native verifier',async t=>{
 const h=await harness(t);const body={kind:'execution-observation',caseId:h.body.caseId,bundleHash:h.body.bundleHash,observation:{outcome:'error',stage:'execute',errorType:'CircuitExecutionException',errorCode:'NIGHTPORT_SECRET_MISMATCH'}};
 const {runId}=await (await h.post(body)).json();const r=await (await h.fetch(h.base+'/runs/'+runId)).json();assert.equal(r.status,'FAIL');assert.equal(r.independentlyVerified,false);assert.equal(h.executions(),0);
});

const compareFixture={outcome:'success',proofData:{input:{value:[],alignment:[]},output:{value:[],alignment:[]},public_transcript:[],private_transcript_outputs:[]}};
for (const match of [true,false]) test('valid proof with execution comparison '+match, async t=>{
 const h=await harness(t,'pass',60000,'counter','increment',{outcome:'prove'},compareFixture);
 const execution=structuredClone(compareFixture);if(!match) execution.proofData.public_transcript=['pop'];
 const {runId}=await (await h.post({...h.body,execution})).json();await h.session.waitForWork();
 const result=await (await h.fetch(h.base+'/runs/'+runId)).json();
 assert.equal(result.independentlyVerified,true);assert.equal(result.status,match?'PASS':'FAIL');
 assert.equal(result.executionComparison.status,match?'MATCH':'MISMATCH');
});

for(const variant of ['pass','wrong-expectation','missing-device-observation'])test('value assertions through report API: '+variant,async t=>{
 const reference={...compareFixture,assertionObservations:{result:{kind:'uint',value:'5'}}};
 const expect={outcome:'prove',result:{kind:'uint',value:variant==='wrong-expectation'?'6':'5'}};
 const h=await harness(t,'pass',60000,'counter','increment',expect,reference);
 const execution=structuredClone(reference);
 if(variant==='missing-device-observation')delete execution.assertionObservations;
 const {runId}=await (await h.post({...h.body,execution})).json();await h.session.waitForWork();
 const result=await (await h.fetch(h.base+'/runs/'+runId)).json();
 assert.equal(result.independentlyVerified,true);
 assert.equal(result.status,variant==='pass'?'PASS':'FAIL');
 assert.equal(result.assertions.status,variant==='pass'?'PASS':'FAIL');
 if(variant==='wrong-expectation'){
  assert.equal(result.executionComparison.status,'MATCH');
  assert.equal(result.error,'ASSERTION_FAILED: result');
 }
});
