import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {summarizeReport,formatReport,watchSessionReport,readReport} from './session-report.mjs';

const proof=id=>({caseId:id,status:'PASS',category:'PASS',independentlyVerified:true,verificationKind:'native-proof-verification',executionComparison:'MATCH',assertions:'PASS',assertionChecks:[{status:'PASS',pcMatch:true,deviceMatch:true}]});
const diagnostic=()=>({session:'1639e237-b772-44e9-a951-15bc6c313223',status:'PASS',cases:[proof('post'),{caseId:'reject',status:'PASS',category:'EXPECTED_REJECTION',independentlyVerified:false,verificationKind:'device-execution-observation',executionComparison:'MATCH',assertions:'NOT_REQUESTED',assertionChecks:[]},proof('delete')]});
test('report counts proofs separately from expected rejection and assertions',()=>{
  const r=summarizeReport(diagnostic());assert.equal(r.status,'PASS');assert.equal(r.independentProofs,2);assert.equal(r.executionMatches,3);assert.deepEqual(r.assertions,{passed:2,total:2});
  assert.match(formatReport(r),/EXPECTED REJECTION \(device observation\)/);assert.match(formatReport(r,'ko'),/독립 증명 2개/);
});
test('incomplete, failed and unavailable results never become PASS',()=>{
  for(const change of [d=>d.status='INCOMPLETE',d=>d.cases[0].status='NOT_RUN',d=>d.cases[0].category='REPORT_UNAVAILABLE',d=>d.cases[0].assertionChecks=[],d=>d.cases[0].assertionChecks[0].deviceMatch=false,d=>d.cases[0].status='FAIL']){
    const d=diagnostic();change(d);assert.notEqual(summarizeReport(d).status,'PASS');
  }
  assert.equal(summarizeReport({status:'PASS',cases:[]}).status,'INCOMPLETE');
});
test('report UUID rejects traversal',async()=>{await assert.rejects(readReport('../escape'),/UUID/);});
test('live reporter waits for writes, prints once and leaves server lifecycle alone',async()=>{
  const lines=[],events=[];let status='INCOMPLETE';
  const r=summarizeReport(diagnostic());
  const session={sessionDir:path.resolve('reports',r.session),getSummary:()=>({status}),waitForWork:async()=>{events.push('wait');}};
  const watcher=watchSessionReport(session,{intervalMs:100000,log:l=>lines.push(l),read:async()=>{events.push('read');return r;},onFailure:()=>assert.fail('unexpected failure')});
  try{await watcher.tick();assert.equal(lines.length,0);status='PASS';await watcher.tick();await watcher.tick();assert.equal(lines.filter(l=>l.includes('Session result')).length,1);assert.deepEqual(events.slice(0,2),['wait','read']);}
  finally{await watcher.stop();}
  assert.equal(lines.filter(l=>l.includes('Session result')).length,1);
});
test('sequential failure is shown with pending cases before all cases complete',async()=>{
  let failures=0;const lines=[],d=diagnostic();d.status='INCOMPLETE';d.cases[0].status='FAIL';d.cases[2].status='NOT_RUN';
  const r=summarizeReport(d),session={sessionDir:path.resolve('reports',r.session),getSummary:()=>({status:'INCOMPLETE',failed:1}),waitForWork:async()=>{}};
  const watcher=watchSessionReport(session,{intervalMs:100000,log:l=>lines.push(l),read:async()=>r,onFailure:()=>failures++});
  try{await watcher.tick();assert.match(lines[0],/FAIL — Session result/);assert.match(lines[0],/NOT_RUN delete/);assert.equal(failures,1);}finally{await watcher.stop();}
});
