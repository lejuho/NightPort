import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(process.argv[2]??'reports/verified');
const suites=[];
for(const e of await fs.readdir(root,{withFileTypes:true})) {
  if(!e.isDirectory())continue;
  const file=path.join(root,e.name,'summary.json');
  try {suites.push({file,time:(await fs.stat(file)).mtimeMs,data:JSON.parse(await fs.readFile(file,'utf8'))});}
  catch(e){if(e.code!=='ENOENT')throw e;}
}
suites.sort((a,b)=>b.time-a.time);
if(!suites.length){console.log('통합 보고서 없음');process.exitCode=1;}
else {
  const {file,data:s}=suites[0];
  console.log(file);
  console.table(s.cases.map(({resultPath,...r})=>r));
  console.log(`${s.status}: ${s.passed}/${s.total} PASS, ${s.failed} FAIL, ${s.pending} INCOMPLETE; 독립 검증 증명 ${s.independentlyVerifiedProofs}개; 실행 비교 ${s.executionMatches??0}/${s.total} MATCH`);
}
