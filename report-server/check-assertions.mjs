import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve('reports/verified');
try {
 let file=process.argv[2];
 if(!file){
  const candidates=[];
  for(const d of await fs.readdir(root,{withFileTypes:true}))if(d.isDirectory()){
   const p=path.join(root,d.name,'summary.json');
   try{const s=JSON.parse(await fs.readFile(p,'utf8'));if(s.cases?.some(c=>c.assertions&&c.assertions!=='NOT_REQUESTED'))candidates.push({p,time:(await fs.stat(p)).mtimeMs});}catch{}
  }
  candidates.sort((a,b)=>b.time-a.time);file=candidates[0]?.p;
 }
 if(!file)throw Error('No suite with value assertions. Rebuild the APK and run an assertion bundle first.');
 console.log(path.resolve(file));
 const s=JSON.parse(await fs.readFile(file,'utf8')),rows=[];
 for(const c of s.cases){
  if(!c.assertions||c.assertions==='NOT_REQUESTED')continue;
  const r=JSON.parse(await fs.readFile(path.resolve(path.dirname(file),c.resultPath),'utf8'));
  for(const a of r.assertions?.checks??[])rows.push({case:c.caseId,path:a.path,status:a.status,pc:a.pcMatch,phone:a.deviceMatch});
  if(r.assertions?.status!=='PASS'||c.status!=='PASS')process.exitCode=1;
  for(const a of r.assertions?.checks??[])if(a.status!=='PASS')console.log(JSON.stringify(a,null,2));
 }
 console.table(rows);
 if(!rows.length||s.cases.some(c=>c.status!=='PASS'))process.exitCode=1;
 console.log(`${process.exitCode?'FAIL':'PASS'}: ${rows.filter(r=>r.status==='PASS').length}/${rows.length} value assertions. Device observations are not cryptographically bound by this comparison.`);
}catch(e){console.error(e.message);process.exitCode=1;}
