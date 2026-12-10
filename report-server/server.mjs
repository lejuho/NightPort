import {preflightRequest} from './device-preflight.mjs';
import {evaluateAssertions} from './assertions.mjs';
import { compareExecution, canonical } from './execution-comparison.mjs';
import { runReference } from './reference.mjs';
import { normalizeObservation, evaluateObservation } from './rejection-policy.mjs';
import { validateManifest } from './manifest-validation.mjs';
import { readFile, writeFile, mkdir, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';

export const sha = b => createHash('sha256').update(b).digest('hex');
const protocol = 'midnight-mobile-test/2';
const ensure = (ok, message) => { if (!ok) throw new Error(message); };
const parse = b => JSON.parse(b.toString('utf8').replace(/^\uFEFF/, ''));
export async function snapshot(manifestPath, destination) {
  const root = await realpath(path.dirname(manifestPath));
  const m = parse(await readFile(manifestPath));
  validateManifest(m);
  const c = m.contract.circuits.find(c => c.name === m.cases[0].circuit);
  const definitions = [[m.contract.js, 'contract-js'], ...m.contract.circuits.flatMap(c =>
    [[c.prover, 'prover-key'], [c.verifier, 'verifier-key'], [c.zkir, 'zkir']])];
  const files = [], contents = new Map(); let total = 0;
  for (const [name, role] of definitions) {
    ensure(typeof name === 'string' && !/[\\:]/.test(name) && name.split('/').every(p => p && p !== '.' && p !== '..'), '잘못된 산출물 경로');
    ensure(!contents.has(name), '중복 산출물 경로');
    const resolved = await realpath(path.join(root, name)), relative = path.relative(root, resolved);
    ensure(relative && !relative.startsWith('..') && !path.isAbsolute(relative), '번들 밖의 산출물');
    const info = await stat(resolved); ensure(info.isFile() && info.size <= 128 * 1024 * 1024, '파일 크기 제한');
    total += info.size; ensure(total <= 512 * 1024 * 1024, '번들 크기 제한');
    const bytes = await readFile(resolved);
    files.push({ path: name, role, bytes: bytes.length, sha256: sha(bytes) }); contents.set(name, bytes);
    const target = path.join(destination, name); await mkdir(path.dirname(target), { recursive: true }); await writeFile(target, bytes);
  }
  await writeFile(path.join(destination, 'manifest.json'), JSON.stringify(m));
  const index = { ...(m.witnessModule?{witnessModule:m.witnessModule}:{}), ...(m.scenario?{scenario:m.scenario}:{}), protocol, schema: 2, compatibility: m.compatibility, contract: m.contract, environment: m.environment, cases: m.cases, ...(m.executionComparison ? {executionComparison:m.executionComparison} : {}), files };
  const bytes = Buffer.from(JSON.stringify(index));
  return { index, bytes, hash: sha(bytes), contents, fixture: destination, vkHash: files.find(f => f.path === c.verifier).sha256 };
}

export function runNative(executable, input, fixture, report) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, [input, fixture, report], { shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    let diagnostic = '', expired = false;
    const collect = chunk => { diagnostic = (diagnostic + chunk.toString()).slice(-8192); };
    child.stdout.on('data', collect); child.stderr.on('data', collect);
    const timer = setTimeout(() => { expired = true; child.kill('SIGKILL'); }, 120_000);
    child.on('error', e => { clearTimeout(timer); reject(e); });
    child.on('close', code => { clearTimeout(timer); if (expired) reject(new Error('네이티브 검증 시간 초과')); else resolve({ code, diagnostic }); });
  });
}

export async function createSession({ manifestPath, executable, reportsDir, ttlMs = 30 * 60_000, native = runNative, log = console.log, onResult = async () => {}, reference = runReference }) {
  const manifest = parse(await readFile(manifestPath));
  if (manifest.cases?.length > 1) {
    const { createSuiteSession } = await import("./suite-server.mjs");
    return createSuiteSession({ manifestPath, executable, reportsDir, ttlMs, native, log, reference });
  }
  const sessionDir = path.join(reportsDir, randomUUID());
  const bundle = await snapshot(manifestPath, path.join(sessionDir, 'fixture'));
  if (bundle.index.executionComparison) log('REFERENCE ' + bundle.index.cases[0].id + ': PC 기준 실행 준비');
  const pcReference = bundle.index.executionComparison ? await reference(bundle.fixture, path.join(sessionDir, 'pc-reference.json')) : null;
  const token = randomBytes(32).toString('hex'), prefix = `/s/${token}`, expiresAt = Date.now() + ttlMs;
  let job = null, accepting = false, work = Promise.resolve();
  const send = (res, code, value) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
  const persist = async () => { await writeFile(path.join(sessionDir, 'result.json'), JSON.stringify(job, null, 2)); await onResult(); };
  async function verify(body) {
    const input = path.join(sessionDir, 'input'); await mkdir(input, { recursive: true });
    await writeFile(path.join(input, 'bundle-index.json'), bundle.bytes);
    await writeFile(path.join(input, 'proven.tx.hex'), body.transactionHex);
    await writeFile(path.join(sessionDir, 'device-report.json'), JSON.stringify({ ...body, transactionHex: undefined, trust: 'device-reported' }, null, 2));
    const output = path.join(input, 'independent-verification.json');
    await writeFile(output, JSON.stringify({ status: 'NOT_RUN', independentlyVerified: false }));
    const execution = await native(executable, input, bundle.fixture, output);
    const report = parse(await readFile(output));
    ensure(execution.code === 0, `네이티브 검증 실패: ${report.error ?? '종료 코드 ' + execution.code}`);
    ensure(report.status === 'PASS' && report.independentlyVerified === true && report.scope === 'single-contract-call-proof-only', '검증기가 PASS를 반환하지 않았습니다.');
    ensure(report.adapterVersion === 5, 'Rust 검증기를 다시 빌드하세요. adapterVersion 5가 필요합니다.');
    ensure(report.contractName === bundle.index.contract.name && report.circuitId === bundle.index.cases[0].circuit, '검증 보고서의 컨트랙트/회로 불일치');
    ensure(report.transactionSha256 === job.transactionSha256 && report.bundleIndexSha256 === bundle.hash && report.verifierKeySha256 === bundle.vkHash, '검증 결과와 세션 입력의 해시 불일치');
    ensure(['zeroProof', 'changedProof', 'changedAddress'].every(k => report.negativeControls?.[k] === 'REJECTED'), '변조 대조군 검증 미완료');
    const comparison = compareExecution(pcReference, body.execution);
    const assertions = evaluateAssertions(bundle.index.cases[0].expect, pcReference, body.execution, comparison);
    job = { ...job, status: comparison.status === 'MISMATCH' || assertions.status === 'FAIL' ? 'FAIL' : 'PASS', verificationKind: 'native-proof-verification', independentlyVerified: true, report, executionComparison: comparison, assertions,
      ...(comparison.status === 'MISMATCH' ? {error:'PC/폰 실행 결과 불일치'} : assertions.status === 'FAIL' ? {error:'ASSERTION_FAILED: '+assertions.checks.filter(c=>c.status==='FAIL').map(c=>c.path).join(', ')} : {}) };
    log(`${job.status} ${job.caseId}: PC 독립 검증 ${report.verifyMs}ms / 변조 대조군 3개 거절`);
  }
  const handleRequest = async (req, res) => {
    try {
      const route = req.url?.split('?')[0];
      if (!route?.startsWith(prefix + '/')) return send(res, 401, { error: 'unauthorized' });
      if (Date.now() >= expiresAt) return send(res, 410, { error: '세션 만료. 새 QR을 사용하세요.' });
      if (req.method === 'POST' && route === prefix + '/preflight') {const r=await preflightRequest(req,bundle.index,bundle.hash,sessionDir);return send(res,r.code,r.body);}
      if (req.method === 'GET' && route === prefix + '/bundle') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return res.end(bundle.bytes); }
      if (req.method === 'GET' && route.startsWith(prefix + '/files/')) {
        let name; try { name = decodeURIComponent(route.slice((prefix + '/files/').length)); } catch { return send(res, 400, { error: '잘못된 파일 경로' }); }
        const bytes = bundle.contents.get(name); if (!bytes) return send(res, 404, { error: 'file not found' });
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': bytes.length, 'Cache-Control': 'no-store' }); return res.end(bytes);
      }
      if (req.method === 'GET' && job && route === prefix + '/runs/' + job.runId) return send(res, 200, job);
      if (req.method !== 'POST' || route !== prefix + '/reports') return send(res, 404, { error: 'not found' });
      if (accepting) return send(res, 409, { error: '다른 업로드 수신 중' });
      accepting = true;
      let body;
      try {
        ensure(req.headers['content-type']?.split(';')[0] === 'application/json', 'application/json이 필요합니다.');
        const chunks = []; let size = 0;
        for await (const chunk of req) { size += chunk.length; ensure(size <= 2 * 1024 * 1024, '업로드 제한 2 MiB'); chunks.push(chunk); }
        body = parse(Buffer.concat(chunks));
        ensure(body.bundleHash === bundle.hash && body.caseId === bundle.index.cases[0].id, '세션 번들/케이스 불일치');
        if (body.kind === 'execution-observation') {
          ensure(body.transactionHex === undefined, '관찰 보고서에는 트랜잭션을 넣지 마세요.');
          const observed = normalizeObservation(body.observation);
          const receiptHash = sha(Buffer.from(JSON.stringify({ bundleHash: bundle.hash, caseId: body.caseId, observed })));
          if (job) {
            if (job.receiptHash !== receiptHash) return send(res, 409, { error: '이미 다른 결과를 받은 세션입니다.' });
            return send(res, 202, { runId: job.runId });
          }
          const evaluation = evaluateObservation(bundle.index.cases[0].expect, observed);
          const comparison = compareExecution(pcReference, observed);
          evaluation.executionComparison = comparison;
          if (comparison.status === 'MISMATCH') { evaluation.status = 'FAIL'; evaluation.reason = 'EXECUTION_MISMATCH'; }
          job = { runId: randomUUID(), contractName: bundle.index.contract.name, circuitId: bundle.index.cases[0].circuit,
            caseId: body.caseId, bundleHash: bundle.hash, receiptHash, ...evaluation };
          try {
            await writeFile(path.join(sessionDir, 'bundle-index.json'), bundle.bytes);
            await writeFile(path.join(sessionDir, 'device-report.json'), JSON.stringify({ kind: body.kind, caseId: body.caseId, bundleHash: bundle.hash, observation: observed, measurement: body.measurement ?? null, trust: 'device-reported' }, null, 2));
            await persist();
          } catch (error) { job = null; throw error; }
          log(job.status + ' ' + job.caseId + ': ' + job.reason + ' / 기기 보고 기반, 암호학적 독립 검증 아님');
          return send(res, 202, { runId: job.runId });
        }
        ensure(body.kind === undefined || body.kind === 'proof', '지원하지 않는 보고서 종류');
        ensure(bundle.index.cases[0].expect.outcome === 'prove', '거절 기대 케이스에서 증명 업로드는 허용하지 않습니다.');
        ensure(typeof body.transactionHex === 'string' && /^(?:[0-9a-fA-F]{2})+$/.test(body.transactionHex), '잘못된 트랜잭션 hex');
        const txHash = sha(Buffer.from(body.transactionHex, 'hex'));
        const executionUploadHash = pcReference ? sha(Buffer.from(canonical(body.execution ?? null))) : null;
        if (job) {
          if (job.transactionSha256 !== txHash || (pcReference && job.executionUploadHash !== executionUploadHash)) return send(res, 409, { error: '이 세션은 이미 다른 증명을 받았습니다. 새 QR을 사용하세요.' });
          return send(res, 202, { runId: job.runId });
        }
        job = { contractName: bundle.index.contract.name, circuitId: bundle.index.cases[0].circuit, runId: randomUUID(), caseId: body.caseId, bundleHash: bundle.hash, transactionSha256: txHash, executionUploadHash, status: 'VERIFYING', independentlyVerified: false };
        try { await persist(); } catch (error) { job = null; throw error; }
        work = verify(body).catch(error => { job = { ...job, status: 'FAIL', independentlyVerified: false, error: error.message }; log(`FAIL ${job.caseId}: ${error.message}`); }).then(persist);
        // 저장 오류도 처리되지 않은 promise rejection으로 남기지 않습니다.
        work.catch(error => log(`보고서 저장 오류: ${error.message}`));
        return send(res, 202, { runId: job.runId });
      } finally { accepting = false; }
    } catch (error) { if (!res.headersSent && !res.destroyed) send(res, 400, { error: error.message }); }
  };
  const server = http.createServer(handleRequest);
  server.requestTimeout = 30_000; server.headersTimeout = 15_000;
  return { server, handleRequest, token, expiresAt, bundleHash: bundle.hash, sessionDir, prefix, getResult: () => job, waitForWork: () => work };
}
