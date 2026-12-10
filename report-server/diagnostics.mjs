import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const DIAGNOSE_HELP = `nightport diagnose --session <UUID> --out <new-file.json> [--reports <directory>] [--include-error-text]
Export selected PC report diagnostics. No APK rebuild required.
Default excludes input/private values, transaction bodies, QR tokens and raw errors.
Identifiers, error codes and selected device/version metadata are included; review before sharing.
--include-error-text includes potentially sensitive error text. Never uploads anything.
PC 보고서 진단을 저장합니다. 기본적으로 입력·비공개 상태·토큰·오류 원문을 제외합니다.`;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = x => typeof x==='string' ? x.replace(/[\x00-\x1f\x7f]/g,'').slice(0,160) : null;
const id = x => typeof x==='string' && /^[\w.:-]{1,128}$/.test(x) ? x : null;
const hash = x => typeof x==='string' && /^[a-f0-9]{64}$/i.test(x) ? x : null;
// Preserve the complete base/split APK list; accept legacy scalar measurements.
const apkHashes = x => {
  const values=Array.isArray(x)?x:typeof x==='string'?[x]:null;
  return values?.length && values.every(v=>hash(v)!==null) ? values.map(v=>v.toLowerCase()) : null;
};
const pick = (x,values) => values.includes(x) ? x : 'UNKNOWN';
const status = x => pick(typeof x==='object'&&x ? x.status : x,['PASS','FAIL','INCOMPLETE','NOT_RUN','VERIFYING','MATCH','MISMATCH','NOT_CHECKED','NOT_REQUESTED']);
const within = (root,target) => {const r=path.relative(root,target);return r===''||(!r.startsWith('..'+path.sep)&&r!=='..'&&!path.isAbsolute(r));};
function environment(m) {
  if(!m || typeof m!=='object')return null;
  return {model:text(m.model),androidApi:Number.isInteger(m.androidApi)?m.androidApi:null,versionName:text(m.versionName),apkSha256:apkHashes(m.apkSha256),runnerVersion:text(m.runnerVersion),compactRuntime:text(m.compactRuntime),kuira:text(m.kuira),trust:'device-reported; not attestation'};
}
export async function diagnose({reports,session,includeErrorText=false}) {
  if(!uuid.test(session))throw Error('Session must be a UUID');
  const base=await fs.realpath(reports), root=await fs.realpath(path.join(base,session));
  if(!within(base,root)||root===base)throw Error('Unsafe session directory');
  const inventory=[];
  async function read(relative,label) {
    try {
      const target=path.resolve(root,relative);
      if(!within(root,target))throw Object.assign(Error(),{code:'UNSAFE_PATH'});
      const real=await fs.realpath(target);
      if(!within(root,real))throw Object.assign(Error(),{code:'UNSAFE_PATH'});
      const handle=await fs.open(real,'r');
      let data;
      try {const stat=await handle.stat();if(!stat.isFile()||stat.size>8*1024*1024)throw Object.assign(Error(),{code:'OVERSIZED_OR_NOT_FILE'});
        const bytes=Buffer.alloc(8*1024*1024+1);const {bytesRead}=await handle.read(bytes,0,bytes.length,0);
        if(bytesRead>8*1024*1024)throw Object.assign(Error(),{code:'OVERSIZED_OR_NOT_FILE'});
        data=JSON.parse(bytes.subarray(0,bytesRead).toString('utf8'));
        if(!data||typeof data!=='object'||Array.isArray(data))throw SyntaxError();
      }finally{await handle.close();}
      inventory.push({file:label,status:'PRESENT'});return data;
    } catch(e) {inventory.push({file:label,status:e.code==='ENOENT'?'MISSING':e instanceof SyntaxError?'INVALID_JSON':['UNSAFE_PATH','OVERSIZED_OR_NOT_FILE'].includes(e.code)?e.code:'READ_ERROR'});return null;}
  }
  const summary=await read('summary.json','summary.json');
  const preflight=await read('device-preflight.json','device-preflight.json');
  const index=await read('bundle-index.json','bundle-index.json');
  const cases=[];
  const entries=Array.isArray(summary?.cases)?summary.cases.slice(0,1000):[{}];
  for(let n=0;n<entries.length;n++) {
    const c=entries[n]??{};
    const rel=summary ? c.resultPath : 'result.json';
    const valid=typeof rel==='string' && (rel==='result.json'||/^cases\/[0-9a-f-]{36}\/result\.json$/i.test(rel));
    const r=valid?await read(rel,`case[${n}]/result.json`):null;
    if(!valid)inventory.push({file:`case[${n}]/result.json`,status:c.status==='NOT_RUN'?'NOT_RUN':'UNSAFE_OR_MISSING_PATH'});
    const device=r?await read(path.posix.join(path.posix.dirname(rel),'device-report.json'),`case[${n}]/device-report.json`):null;
    const s=status(r?.status??c.status), comparison=status(r?.executionComparison??c.executionComparison), assertions=status(r?.assertions??c.assertions);
    const expected=r?.reason==='EXPECTED_REJECTION_MATCHED'||c.reason==='EXPECTED_REJECTION_MATCHED';
    const category=!r?'REPORT_UNAVAILABLE':s==='PASS'?(expected?'EXPECTED_REJECTION':'PASS'):comparison==='MISMATCH'?'EXECUTION_MISMATCH':assertions==='FAIL'?'ASSERTION_FAILURE':r.observed?.outcome==='error'?'EXECUTION_ERROR':s==='FAIL'?'VERIFICATION_OR_PROCESSING_FAILURE':'INCOMPLETE';
    const item={index:n,caseId:id(c.caseId??r?.caseId),circuitId:id(c.circuitId??r?.circuitId),status:s,category,
      stage:pick(r?.observed?.stage,['download','execute','prove','upload','verify']),code:id(r?.observed?.errorCode??c.code),
      independentlyVerified:r?.independentlyVerified===true,verificationKind:pick(r?.verificationKind,['native-proof-verification','device-execution-observation']),
      executionComparison:comparison,assertions,
      assertionChecks:Array.isArray(r?.assertions?.checks)?r.assertions.checks.slice(0,1000).map((a,i)=>({index:i,status:status(a.status),pcMatch:a.pcMatch===true,deviceMatch:a.deviceMatch===true})):[],
      negativeControls:Object.fromEntries(['changedAddress','changedProof','zeroProof'].map(k=>[k,pick(r?.report?.negativeControls?.[k],['REJECTED','ACCEPTED'])])),
      environment:environment(device?.measurement)};
    if(includeErrorText)item.errorText=[r?.error,r?.observed?.message,r?.observed?.errorMessage].filter(x=>typeof x==='string').map(x=>x.slice(0,8192));
    cases.push(item);
  }
  return {schema:1,kind:'nightport-diagnostics',session,createdAt:new Date().toISOString(),status:status(summary?.status??cases[0]?.status),
    bundleHash:hash(summary?.bundleHash??index?.bundleHash),
    privacy:{rawErrorTextIncluded:includeErrorText,excluded:['input values','witness values','private state','assertion values','transaction bodies','QR URLs/tokens','installation identifiers','local source paths'],note:'Case identifiers, error codes and device/version metadata are included. Review before sharing.'},
    scope:'Existing PC reports only. Not a new verification, device crash capture, or on-chain validation.',
    preflight:{status:preflight?pick(preflight.status,['READY_FOR_EXECUTION','BLOCKED']):'NOT_CHECKED',errorCount:Array.isArray(preflight?.errors)?preflight.errors.length:null,environment:environment(preflight?.measurement)},
    inventory,cases,caseLimitReached:Array.isArray(summary?.cases)&&summary.cases.length>1000};
}
export async function diagnosticsCli(args) {
  const options={reports:fileURLToPath(new URL('./reports/verified',import.meta.url))};
  for(let i=1;i<args.length;i++) {
    const flag=args[i];
    if(flag==='--include-error-text'){options.includeErrorText=true;continue;}
    if(!['--session','--out','--reports'].includes(flag)||!args[i+1]||args[i+1].startsWith('--'))throw Error(DIAGNOSE_HELP);
    const key=flag.slice(2);if(key!=='reports'&&options[key]!==undefined)throw Error('Duplicate option: '+flag);options[key]=args[++i];
  }
  if(!options.session||!options.out)throw Error(DIAGNOSE_HELP);
  const report=await diagnose(options);
  await fs.writeFile(options.out,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log('Diagnostic report saved: '+path.resolve(options.out));
  console.log('Existing reports only; no new proof verification. Review before sharing.');
  if(options.includeErrorText)console.log('WARNING: Raw error text may contain secrets, paths or tokens.');
}
