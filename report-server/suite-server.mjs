import {preflightRequest} from './device-preflight.mjs';
import { createSession, snapshot, sha } from './server.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { randomUUID, randomBytes } from 'node:crypto';

export async function createSuiteSession({manifestPath,executable,reportsDir,ttlMs,native,log,reference}) {
  const sessionDir=path.join(reportsDir,randomUUID());
  const bundle=await snapshot(manifestPath,path.join(sessionDir,'fixture'));
  const token=randomBytes(32).toString('hex'),prefix=`/s/${token}`,expiresAt=Date.now()+ttlMs;
  const sequential=!!bundle.index.scenario;
  const references=sequential?await reference(bundle.fixture,path.join(sessionDir,'scenario-reference.json')):null;
  if(sequential&&(!Array.isArray(references.steps)||references.steps.length!==bundle.index.cases.length))throw Error('Scenario reference missing steps');
  const children=[];
  let clientRunId=null;
  let writing=Promise.resolve();
  const summary=()=>{
    const cases=children.map((c,i)=>{
      const r=c.getResult();
      return {caseId:bundle.index.cases[i].id,circuitId:bundle.index.cases[i].circuit,status:r?.status??'NOT_RUN',
        independentlyVerified:r?.independentlyVerified??false,verificationKind:r?.verificationKind??null,
        ledger:r?.executionComparison?.ledger?.actual??null,
        scenarioState:r?.executionComparison?.scenarioState?.actual??null,
        executionComparison:r?.executionComparison?.status??'NOT_CHECKED',
        assertions:r?.assertions?.status??'NOT_REQUESTED',
        reason:r?.reason??r?.error??null,code:r?.observed?.errorCode??null,
        resultPath:path.relative(sessionDir,path.join(c.sessionDir,'result.json')).split(path.sep).join('/')};
    });
    const passed=cases.filter(c=>c.status==='PASS').length,failed=cases.filter(c=>c.status==='FAIL').length;
    return {scenario:bundle.index.scenario??null,schema:1,kind:'test-suite',bundleHash:bundle.hash,clientRunId,contract:bundle.index.contract.name,
      status:passed+failed===cases.length&&cases.length>0?(failed?'FAIL':'PASS'):'INCOMPLETE',
      total:cases.length,passed,failed,pending:cases.length-passed-failed,
      independentlyVerifiedProofs:cases.filter(c=>c.independentlyVerified).length,executionMatches:cases.filter(c=>c.executionComparison==='MATCH').length,cases};
  };
  const persist=()=>{writing=writing.catch(()=>{}).then(()=>writeFile(path.join(sessionDir,'summary.json'),JSON.stringify(summary(),null,2)));return writing;};
  const m={...(bundle.index.witnessModule?{witnessModule:bundle.index.witnessModule}:{}),...(bundle.index.scenario?{scenario:bundle.index.scenario}:{}),schema:bundle.index.schema,compatibility:bundle.index.compatibility,contract:bundle.index.contract,environment:bundle.index.environment,...(bundle.index.executionComparison?{executionComparison:bundle.index.executionComparison}:{})};
  for(let i=0;i<bundle.index.cases.length;i++) {
    const file=path.join(bundle.fixture,`case-${i}.json`);
    await writeFile(file,JSON.stringify({...m,cases:[bundle.index.cases[i]]}));
    children.push(await createSession({manifestPath:file,executable,reportsDir:path.join(sessionDir,'cases'),
      ttlMs:Math.max(0,expiresAt-Date.now()),native,log,reference:sequential?async()=>references.steps[i]:reference,onResult:persist}));
  }
  bundle.index.suite={version:1,isolation:sequential?'sequential-state':'fresh-context-per-case',cases:children.map((c,i)=>({caseId:bundle.index.cases[i].id,basePath:c.prefix,bundleHash:c.bundleHash}))};
  bundle.bytes=Buffer.from(JSON.stringify(bundle.index));bundle.hash=sha(bundle.bytes);
  await writeFile(path.join(sessionDir,'bundle-index.json'),bundle.bytes);await persist();
  const send=(res,code,value)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
  const handleRequest=async(req,res)=>{
    try {
      const route=req.url?.split('?')[0];
      if(Date.now()>=expiresAt)return send(res,410,{error:'세션 만료'});
      const child=children.find(c=>route?.startsWith(c.prefix+'/'));
      if(child&&sequential&&req.method==='POST'){const n=children.indexOf(child);if(children.slice(0,n).some(c=>c.getResult()?.status!=='PASS'))return send(res,409,{error:'SCENARIO_PREVIOUS_STEP_NOT_PASS'});}
      if(child){if(req.method==='POST'&&!clientRunId)return send(res,409,{error:'먼저 suite 실행을 시작하세요.'});return await child.handleRequest(req,res);}
      if(!route?.startsWith(prefix+'/'))return send(res,401,{error:'unauthorized'});
      if(req.method==='POST'&&route===prefix+'/preflight'){const r=await preflightRequest(req,bundle.index,bundle.hash,sessionDir);return send(res,r.code,r.body);}
      if(req.method==='POST'&&route===prefix+'/start') {
        if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(res,400,{error:'JSON required'});
        const chunks=[];let size=0;
        for await(const chunk of req){size+=chunk.length;if(size>1024)return send(res,400,{error:'request too large'});chunks.push(chunk);}
        let body;try{body=JSON.parse(Buffer.concat(chunks));}catch{return send(res,400,{error:'invalid JSON'});}
        if(typeof body.clientRunId!=='string'||!/^[0-9a-f-]{36}$/.test(body.clientRunId))return send(res,400,{error:'invalid run id'});
        if(clientRunId&&clientRunId!==body.clientRunId)return send(res,409,{error:'이미 실행한 QR입니다. 서버에서 새 세션을 시작하세요.'});
        clientRunId=body.clientRunId;await persist();return send(res,200,{clientRunId,bundleHash:bundle.hash});
      }
      if(req.method==='GET'&&route===prefix+'/bundle'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(bundle.bytes);}
      if(req.method==='GET'&&route===prefix+'/summary'){await persist();return send(res,200,summary());}
      if(req.method==='GET'&&route.startsWith(prefix+'/files/')){
        let name;try{name=decodeURIComponent(route.slice((prefix+'/files/').length));}catch{return send(res,400,{error:'잘못된 경로'});}
        const bytes=bundle.contents.get(name);if(!bytes)return send(res,404,{error:'file not found'});
        res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length});return res.end(bytes);
      }
      return send(res,404,{error:'케이스별 세션으로 보고서를 전송하세요.'});
    }catch(e){if(!res.headersSent)send(res,500,{error:e.message});}
  };
  const server=http.createServer(handleRequest);server.requestTimeout=30000;server.headersTimeout=15000;
  return {server,handleRequest,sessionDir,prefix,token,expiresAt,bundleHash:bundle.hash,
    waitForWork:async()=>{await Promise.all(children.map(c=>c.waitForWork()));await writing;},getSummary:summary};
}
