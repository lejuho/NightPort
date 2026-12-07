import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(process.argv[2]??'reports/verified');
const rows=[];
for(const item of await fs.readdir(root,{withFileTypes:true})){
  if(!item.isDirectory())continue;
  try{
    const file=path.join(root,item.name,'result.json');
    const r=JSON.parse(await fs.readFile(file,'utf8'));
    if(r.report?.adapterVersion!==2)continue;
    rows.push({contract:r.contractName,circuit:r.circuitId,status:r.status,verified:r.independentlyVerified,verifyMs:r.report.verifyMs,key:r.report.verifierKeySha256,session:item.name,mtime:(await fs.stat(file)).mtimeMs});
  }catch(e){console.error(`읽기 실패: ${item.name}: ${e.message}`);}
}
rows.sort((a,b)=>a.mtime-b.mtime);
console.table(rows.map(({mtime,...r})=>r));
const a=rows.filter(r=>r.contract==='counter'&&r.circuit==='increment'&&r.status==='PASS'&&r.verified).at(-1);
const b=rows.filter(r=>r.contract==='paired-counter'&&r.circuit==='advance'&&r.status==='PASS'&&r.verified).at(-1);
if(!a||!b){console.log('WAIT 두 종류의 v2 실기기 검증 결과가 모두 필요합니다.');process.exitCode=1;}
else if(a.key===b.key){console.error('FAIL 서로 다른 회로의 검증 키가 같습니다.');process.exitCode=1;}
else console.log('PASS 서로 다른 두 컨트랙트/키에 대한 PC 검증 결과 확보. 동일 APK 사용 여부는 실기기 절차로 확인하세요.');
