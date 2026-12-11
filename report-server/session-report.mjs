import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {diagnose} from './diagnostics.mjs';

export const REPORT_HELP='nightport report --session <UUID> [--reports <directory>] [--json]\nRead one saved session; no new proof verification. Live sessions show this summary automatically.';
export const reportsDirectory=()=>path.resolve(process.env.NIGHTPORT_REPORTS_DIR??fileURLToPath(new URL('./reports/verified',import.meta.url)));
export function summarizeReport(d) {
  const cases=d.cases??[],checks=cases.flatMap(c=>c.assertionChecks??[]);
  const badAssertions=cases.some(c=>c.assertions==='FAIL'||(c.assertions==='PASS'&&!c.assertionChecks?.length))||checks.some(c=>c.status!=='PASS'||!c.pcMatch||!c.deviceMatch);
  const failed=cases.some(c=>c.status==='FAIL')||d.status==='FAIL'||badAssertions;
  const complete=cases.length>0&&cases.every(c=>c.status==='PASS'&&c.category!=='REPORT_UNAVAILABLE');
  const status=failed?'FAIL':complete&&d.status==='PASS'?'PASS':'INCOMPLETE';
  return {session:d.session,status,cases,independentProofs:cases.filter(c=>c.independentlyVerified&&c.verificationKind==='native-proof-verification').length,
    executionMatches:cases.filter(c=>c.executionComparison==='MATCH').length,
    assertions:{passed:checks.filter(c=>c.status==='PASS'&&c.pcMatch&&c.deviceMatch).length,total:checks.length},
    trust:'Existing PC results. Rejections, rollback and value comparisons are observations, not attestation or cryptographic binding of all values. No on-chain submission.'};
}
export async function readReport(session,reports=reportsDirectory()){return summarizeReport(await diagnose({session,reports}));}
export function formatReport(r,lang='en') {
  const ko=lang==='ko';
  return [
    `\n${r.status} — ${ko?'세션 결과':'Session result'} ${r.session}`,
    ...r.cases.map(c=>`${c.status} ${c.caseId??'?'}: ${c.independentlyVerified&&c.verificationKind==='native-proof-verification'?'PROOF VERIFIED':c.category==='EXPECTED_REJECTION'?'EXPECTED REJECTION (device observation)':c.category} / ${c.executionComparison}${c.code?' / '+c.code:''}`),
    ko?`독립 증명 ${r.independentProofs}개 · 실행 비교 ${r.executionMatches}/${r.cases.length} MATCH · 값 assertion ${r.assertions.passed}/${r.assertions.total}`:
      `${r.independentProofs} independent proofs · ${r.executionMatches}/${r.cases.length} execution matches · ${r.assertions.passed}/${r.assertions.total} value assertions`,
    ko?'거절·롤백·값 비교는 관찰 기반입니다. 온체인 제출 없음.':r.trust,
    ...(r.status!=='PASS'?[`nightport diagnose --session ${r.session} --out ./diagnostics-${r.session}.json`]:[])
  ].join('\n');
}
export async function reportCli(args,lang='en') {
  const opt={};
  for(let i=0;i<args.length;i++) {
    const k=args[i];if(!['--session','--reports','--json'].includes(k)||Object.hasOwn(opt,k))throw Error(REPORT_HELP);
    if(k==='--json')opt[k]=true;else{if(!args[i+1]||args[i+1].startsWith('--'))throw Error(REPORT_HELP);opt[k]=args[++i];}
  }
  if(!opt['--session'])throw Error(REPORT_HELP);
  const r=await readReport(opt['--session'],opt['--reports']);
  console.log(opt['--json']?JSON.stringify(r,null,2):formatReport(r,lang));process.exitCode=r.status==='PASS'?0:1;
}
// Keep the server alive after printing: the phone still needs to fetch its final result.
// Completion is read only after pending result writes finish. A sequential failure can
// leave later cases NOT_RUN; report it immediately instead of waiting for every case.
export function watchSessionReport(session,{log=console.log,read=readReport,lang='en',intervalMs=500,onFailure=()=>{process.exitCode=1;}}={}) {
  const id=path.basename(session.sessionDir),root=path.dirname(session.sessionDir);
  let shown='',pending=Promise.resolve(),stopped=false;
  const update=async(final=false)=>{
    const s=session.getSummary?.()??session.getResult?.();
    if(!final&&s?.status!=='PASS'&&s?.status!=='FAIL'&&!s?.failed)return;
    await session.waitForWork();
    const r=await read(id,root),key=JSON.stringify(r);
    // A concurrent summary refresh can briefly expose an incomplete read.
    // Retry on the next tick instead of labelling a completed session as failed.
    if(!final&&s?.status==='PASS'&&r.status==='INCOMPLETE')return;
    if(key===shown)return;
    shown=key;log(formatReport(r,lang));
    if(r.status!=='PASS')onFailure();
    if(!final)log(lang==='ko'?'폰에서 결과를 확인한 뒤 Ctrl+C로 종료하세요. 별도 보고서 명령은 필요 없습니다.':'Confirm the result on the phone, then press Ctrl+C. No separate report command is needed.');
  };
  const tick=()=>{pending=pending.then(()=>stopped?undefined:update()).catch(e=>{log('REPORT ERROR: '+e.message);onFailure();});return pending;};
  const timer=setInterval(tick,intervalMs);
  return {tick,stop:async()=>{stopped=true;clearInterval(timer);await pending;try{await update(true);}catch(e){log('REPORT ERROR: '+e.message);onFailure();}}};
}
