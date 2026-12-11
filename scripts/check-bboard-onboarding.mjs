// Standalone report reader shipped with the sample. It does not re-verify proofs.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {validateBboardExternal} from '../report-server/check-bboard-external.mjs';

export async function checkReport(file) {
  const dir=await fs.realpath(path.dirname(path.resolve(file)));
  const summary=JSON.parse(await fs.readFile(file,'utf8'));
  const rows=validateBboardExternal(summary);
  let count=0;
  for(const c of summary.cases.filter(c=>c.independentlyVerified)) {
    const result=await fs.realpath(path.resolve(dir,c.resultPath));
    assert.ok(result.startsWith(dir+path.sep),'Result path escapes session');
    const r=JSON.parse(await fs.readFile(result,'utf8'));
    assert.equal(r.assertions?.status,'PASS');
    const expected=['result','ledger.state','ledger.message.is_some',...(c.caseId==='post'?['ledger.message.value']:[]),'ledger.sequence'];
    assert.deepEqual(r.assertions.checks.map(a=>a.path).sort(),expected.sort());
    for(const a of r.assertions.checks) {
      assert.equal(a.status,'PASS');assert.equal(a.pcMatch,true);assert.equal(a.deviceMatch,true);count++;
    }
  }
  assert.equal(count,9);
  return rows;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const [id,...extra]=process.argv.slice(2);
    if(extra.length||!id)throw Error('Usage: node check-report.mjs <new-session-UUID | /path/to/summary.json>');
    const root=process.env.NIGHTPORT_REPORTS_DIR??path.join(process.env.NIGHTPORT_DATA_DIR??path.join(os.homedir(),'.local/state/nightport'),'reports/verified');
    const file=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)?path.join(root,id,'summary.json'):path.resolve(id);
    console.table(await checkReport(file));
    console.log('PASS: 2 independent proofs, 3 execution matches, 9/9 value assertions; expected rejection + rollback. No on-chain submission.');
    console.log('Reads existing PC results; does not re-verify proofs. Comparisons and rollback are device observations, not cryptographically bound by this check.');
  }catch(e){console.error('FAIL: '+e.message);process.exitCode=1;}
}
