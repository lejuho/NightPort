import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
const hash=x=>createHash('sha256').update(canonical(x)).digest('hex');
const json=async p=>JSON.parse(await fs.readFile(p,'utf8'));
export function fingerprint(index){const {suite,...stable}=index;return hash(stable);}
export function environmentKey(m){
 if(!m||m.schema!==1||!Array.isArray(m.apkSha256)||!m.apkSha256.length||m.apkSha256.some(h=>!/^([0-9a-f]{64})$/.test(h)))return null;
 const keys=['installationId','manufacturer','model','androidApi','androidRelease','osBuild','abis','packageName','versionCode','versionName','apkSha256','runnerVersion','compactRuntime','kuira'];
 if(keys.some(k=>m[k]===undefined||m[k]===null))return null;
 return hash(Object.fromEntries(keys.map(k=>[k,m[k]])));
}
export function stats(values){const v=[...values].sort((a,b)=>a-b),n=v.length;if(!n)return null;return {n,min:v[0],median:n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2,p95:v[Math.ceil(n*.95)-1],max:v[n-1]};}
function safeChild(root,relative){const dest=path.resolve(root,relative);if(!dest.startsWith(path.resolve(root)+path.sep))throw Error('Report path escapes session');return dest;}
export async function readSession(root,id){
 if(!/^[0-9a-f-]{36}$/.test(id))throw Error('Expected a full session UUID: '+id);
 const dir=path.join(root,id),summary=await json(path.join(dir,'summary.json')),index=await json(path.join(dir,'bundle-index.json'));
 const cases=[];
 for(const c of summary.cases){
  let device=null;try{device=await json(path.join(path.dirname(safeChild(dir,c.resultPath)),'device-report.json'));}catch(e){if(e.code!=='ENOENT')throw e;}
  const m=device?.measurement??null,metrics=device?.device;
  cases.push({caseId:c.caseId,circuitId:c.circuitId,status:c.status,independentlyVerified:c.independentlyVerified,comparison:c.executionComparison,
   sampleEligible:c.status==='PASS'&&c.independentlyVerified===true&&c.executionComparison==='MATCH'&&c.assertions!=='FAIL',
   executeMs:metrics?.executeMs??null,proveMs:metrics?.proveMs??null,measurement:m,environmentKey:environmentKey(m)});
 }
 return {session:id,contract:summary.contract,status:summary.status,lastUpdated:(await fs.stat(path.join(dir,'summary.json'))).mtime.toISOString(),
  bundleFingerprint:fingerprint(index),sessionBundleHash:summary.bundleHash,compatibility:index.compatibility,cases};
}
function validateGroup(sessions){
 if(!sessions.length)throw Error('Select at least one session');
 if(new Set(sessions.map(s=>s.session)).size!==sessions.length)throw Error('Duplicate session selection');
 if(sessions.some(s=>s.status!=='PASS'))throw Error('Selected suites must be complete PASS; inspect failed/incomplete runs in history');
 if(new Set(sessions.map(s=>s.bundleFingerprint)).size!==1)throw Error('Each measurement group must contain one identical bundle fingerprint');
 const samples=sessions.flatMap(s=>s.cases.filter(c=>c.sampleEligible));
 if(!samples.length)throw Error('No independently verified successful samples');
 if(samples.some(c=>!c.environmentKey))throw Error('Missing measurement metadata: rebuild/install APK and collect new sessions');
 if(new Set(samples.map(c=>c.environmentKey)).size!==1)throw Error('Device, APK or runtime differs inside measurement group');
 if(samples.some(c=>[c.executeMs,c.proveMs].some(v=>!Number.isSafeInteger(v)||v<0)))throw Error('Missing/invalid timing; never substituted with zero');
 const shape=s=>canonical(s.cases.map(c=>[c.caseId,c.circuitId,c.sampleEligible]));
 if(sessions.some(s=>shape(s)!==shape(sessions[0])))throw Error('Case coverage differs');
 return {environmentKey:samples[0].environmentKey,environment:samples[0].measurement,
  cases:sessions[0].cases.filter(c=>c.sampleEligible).map(c=>{
   const all=sessions.flatMap(s=>s.cases.filter(x=>x.caseId===c.caseId&&x.circuitId===c.circuitId));
   return {caseId:c.caseId,circuitId:c.circuitId,executeMs:stats(all.map(x=>x.executeMs)),proveMs:stats(all.map(x=>x.proveMs))};
  }),excluded:sessions[0].cases.filter(c=>!c.sampleEligible).map(c=>c.caseId)};
}
export function compareSessions(baseline,candidate){
 const a=validateGroup(baseline),b=validateGroup(candidate);
 if(baseline.some(s=>candidate.some(t=>t.session===s.session)))throw Error('Baseline and candidate overlap');
 if(a.environmentKey!==b.environmentKey)throw Error('NOT_COMPARABLE: device, APK or runtime differs');
 if(canonical(a.cases.map(c=>[c.caseId,c.circuitId]))!==canonical(b.cases.map(c=>[c.caseId,c.circuitId])))throw Error('NOT_COMPARABLE: case IDs/circuits differ');
 const same=baseline[0].bundleFingerprint===candidate[0].bundleFingerprint;
 const delta=(x,y)=>({baseline:x,candidate:y,medianDeltaMs:y.median-x.median,medianDeltaPercent:x.median===0?null:100*(y.median-x.median)/x.median});
 return {schema:1,mode:same?'SAME_BUNDLE_REPEAT':'CHANGED_BUNDLE_COMPARISON',trust:'device-reported timings; not cryptographically bound',
  baseline:baseline.map(s=>s.session),candidate:candidate.map(s=>s.session),baselineFingerprint:baseline[0].bundleFingerprint,candidateFingerprint:candidate[0].bundleFingerprint,
  environment:a.environment,excludedCases:{baseline:a.excluded,candidate:b.excluded},
  warnings:['Descriptive measurements only; no statistical significance or automatic regression verdict.',
   'No warm-up samples silently removed. Key preparation, download and network/PC verification are outside executeMs/proveMs.',
   ...(!same?['Changed bundle contents/inputs may change workload; matching case names does not establish equivalent work.']:[]),
   ...(Math.min(baseline.length,candidate.length)<3?['Fewer than 3 runs per group; repeat measurements before interpreting differences.']:[]),
   ...(new Set([...baseline,...candidate].flatMap(s=>s.cases.filter(c=>c.sampleEligible).map(c=>canonical([c.measurement.thermalStatus,c.measurement.powerSave,c.measurement.plugged])))).size>1?['Thermal/power-saving/charging conditions differ; inspect per-case conditions before interpreting timing differences.']:[])],
  conditions:[...baseline,...candidate].map(s=>({session:s.session,cases:s.cases.map(c=>({caseId:c.caseId,thermalStatus:c.measurement?.thermalStatus,powerSave:c.measurement?.powerSave,batteryTemperatureTenthsC:c.measurement?.batteryTemperatureTenthsC,plugged:c.measurement?.plugged}))})),
  cases:a.cases.map((c,i)=>({caseId:c.caseId,circuitId:c.circuitId,executeMs:delta(c.executeMs,b.cases[i].executeMs),proveMs:delta(c.proveMs,b.cases[i].proveMs)}))};
}
export const PERFORMANCE_HELP='nightport history [--reports <reports/verified>] [--json]\nnightport compare --baseline <session-id[,id...]> --candidate <session-id[,id...]> [--reports <reports/verified>] [--json]\nSame fingerprint: repeated measurements. Different fingerprints: changed bundle comparison.\nRequires identical device installation, APK hash and runtime; missing metadata blocks comparison. Fresh QR/session for each run.';
export function metadataStatus(cases){
 const samples=cases.filter(c=>c.sampleEligible);
 return samples.length===0?'NO_SAMPLES':samples.every(c=>c.environmentKey)?'PRESENT':'MISSING';
}
export function historyError(session,error){
 const code=error.code==='ENOENT'?'INCOMPLETE_REPORT':error instanceof SyntaxError?'INVALID_REPORT':'READ_ERROR';
 const detail=code==='INCOMPLETE_REPORT'?'Required report file missing':code==='INVALID_REPORT'?'Report JSON is invalid':'Unable to read report';
 return {session,status:code,detail,error:error.message};
}
// Every readable session under a reports directory, newest first; unreadable ones are reported, not dropped.
export async function history(root){
 const runs=[],errors=[];for(const e of await fs.readdir(root,{withFileTypes:true}))if(e.isDirectory()&&/^[0-9a-f-]{36}$/.test(e.name)){
  try{const run=await readSession(root,e.name);runs.push({...run,metadataStatus:metadataStatus(run.cases)});}catch(error){errors.push(historyError(e.name,error));}
 }runs.sort((a,b)=>b.lastUpdated.localeCompare(a.lastUpdated));
 return {runs,errors};
}
export async function performanceCli(args){
 const command=args.shift();const opt={};
 for(let i=0;i<args.length;i++){const k=args[i];if(!['--reports','--json',...(command==='compare'?['--baseline','--candidate']:[])].includes(k)||Object.hasOwn(opt,k))throw Error('Unknown/duplicate option: '+k);if(k==='--json')opt[k]=true;else{if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing value: '+k);opt[k]=args[++i];}}
 const root=path.resolve(opt['--reports']??fileURLToPath(new URL('./reports/verified',import.meta.url)));
 if(command==='history'){
  const {runs,errors}=await history(root);
  if(opt['--json'])console.log(JSON.stringify({runs,errors},null,2));else{console.table(runs.map(s=>({session:s.session,contract:s.contract,status:s.status,bundle:s.bundleFingerprint.slice(0,12),samples:s.cases.filter(c=>c.sampleEligible).length,metadata:s.metadataStatus,updated:s.lastUpdated})));if(errors.length){console.table(errors.map(({session,status,detail})=>({session,status,detail})));console.log('Full error details: nightport history --json');}}
 }else{
  if(!opt['--baseline']||!opt['--candidate'])throw Error(PERFORMANCE_HELP);
  const load=s=>Promise.all(s.split(',').map(id=>readSession(root,id)));
  const r=compareSessions(await load(opt['--baseline']),await load(opt['--candidate']));
  if(opt['--json'])console.log(JSON.stringify(r,null,2));else{console.log(r.mode);console.log('Device/APK/runtime: '+r.environment.model+' / '+r.environment.apkSha256.join(',')+' / '+r.environment.compactRuntime+' / '+r.environment.kuira);console.table(r.cases.flatMap(c=>['executeMs','proveMs'].map(metric=>({case:c.caseId,metric,baselineN:c[metric].baseline.n,candidateN:c[metric].candidate.n,baselineMedian:c[metric].baseline.median,candidateMedian:c[metric].candidate.median,deltaMs:c[metric].medianDeltaMs,deltaPercent:c[metric].medianDeltaPercent}))));for(const w of r.warnings)console.log('NOTE '+w);console.log('Conditions and full distributions: use --json');}
 }
}
