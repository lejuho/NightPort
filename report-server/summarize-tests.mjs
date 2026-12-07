import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(process.argv[2]??'reports/verified');
const rows=[];
for(const entry of await fs.readdir(root,{withFileTypes:true})) {
 if(!entry.isDirectory())continue;
 const p=path.join(root,entry.name,'result.json');
 try {const r=JSON.parse(await fs.readFile(p,'utf8'));rows.push({time:(await fs.stat(p)).mtimeMs,case:r.caseId,contract:r.contractName,circuit:r.circuitId,status:r.status,kind:r.verificationKind??(r.report?'native-proof-verification':'unknown'),independentlyVerified:r.independentlyVerified,stage:r.observed?.stage??'',code:r.observed?.errorCode??'',session:entry.name});}
 catch(e){if(e.code!=='ENOENT')console.error(entry.name+': '+e.message);}
}
rows.sort((a,b)=>a.time-b.time);
console.table(rows.slice(-12).map(({time,...r})=>r));
console.log('expected rejection PASS = 기기 관찰과 기대값 일치. independentlyVerified=true인 증명 검증과 구분하세요.');
