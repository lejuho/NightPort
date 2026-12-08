import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {runNative,sha} from './server.mjs';
import {fileURLToPath} from 'node:url';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
export async function checkMulticircuit(summaryFile,binary,native=runNative) {
  summaryFile=path.resolve(summaryFile);
  const suite=await read(summaryFile),suiteDir=path.dirname(summaryFile);
  if(suite.contract!=='multi-counter'||suite.status!=='PASS')throw Error('A passing multi-counter suite is required');
  await fs.writeFile(path.join(suiteDir,'cross-circuit-controls.json'),JSON.stringify({schema:1,status:'NOT_RUN',summaryFile}));
  const samples=[];
  for(const name of ['increment','add']) {
    const row=suite.cases.find(c=>c.circuitId===name&&c.status==='PASS'&&c.independentlyVerified);
    if(!row)throw Error('Missing independently verified circuit: '+name);
    const resultFile=path.resolve(suiteDir,row.resultPath);
    if(!resultFile.startsWith(suiteDir+path.sep))throw Error('Unsafe result path');
    const dir=path.dirname(resultFile),m=await read(path.join(dir,'fixture/manifest.json'));
    if(m.cases[0].circuit!==name)throw Error('Summary/fixture circuit mismatch');
    const c=m.contract.circuits.find(c=>c.name===name);
    samples.push({name,dir,key:await fs.readFile(path.join(dir,'fixture',c.verifier)),keyPath:c.verifier});
  }
  if(sha(samples[0].key)===sha(samples[1].key))throw Error('Distinct verifier keys required for this negative control');
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-multi-control-'));
  const checks=[];
  try {
    for(let i=0;i<samples.length;i++) {
      const a=samples[i],b=samples[1-i];
      for(const mode of ['baseline','wrong-circuit-transaction','wrong-verifier-key']) {
        const trial=path.join(temp,a.name,mode);await fs.mkdir(trial,{recursive:true});
        const input=path.join(trial,'input'),fixture=path.join(trial,'fixture');
        await fs.cp(path.join(a.dir,'input'),input,{recursive:true});
        await fs.cp(path.join(a.dir,'fixture'),fixture,{recursive:true});
        if(mode==='wrong-circuit-transaction')await fs.copyFile(path.join(b.dir,'input/proven.tx.hex'),path.join(input,'proven.tx.hex'));
        if(mode==='wrong-verifier-key') {
          await fs.writeFile(path.join(fixture,a.keyPath),b.key);
          const index=await read(path.join(input,'bundle-index.json'));
          const entry=index.files.find(f=>f.path===a.keyPath);
          entry.bytes=b.key.length;entry.sha256=sha(b.key);
          await fs.writeFile(path.join(input,'bundle-index.json'),JSON.stringify(index));
        }
        const output=path.join(trial,'result.json');
        const exit=await native(binary,input,fixture,output),r=await read(output);
        if(mode==='baseline') {
          if(exit.code!==0||r.status!=='PASS'||!r.independentlyVerified||r.adapterVersion!==5||r.circuitId!==a.name)throw Error('Baseline verification failed: '+a.name);
        } else {
          const expected=mode==='wrong-circuit-transaction'?'ENTRY_POINT_MISMATCH':'PROOF_VERIFICATION_FAILED';
          if(exit.code===0||r.status!=='FAIL'||r.independentlyVerified!==false||!r.error?.includes(expected))throw Error('Unexpected negative-control result: '+JSON.stringify(r));
        }
        checks.push({circuit:a.name,test:mode,status:'PASS',nativeStatus:r.status,error:r.error??null});
      }
    }
    const result={schema:1,status:'PASS',scope:'two-circuit-proof-routing-controls',summaryFile,keys:samples.map(s=>({circuit:s.name,sha256:sha(s.key)})),checks};
    await fs.writeFile(path.join(suiteDir,'cross-circuit-controls.json'),JSON.stringify(result,null,2));
    return result;
  } catch(error) {
    await fs.writeFile(path.join(suiteDir,'cross-circuit-controls.json'),JSON.stringify({schema:1,status:'FAIL',summaryFile,checks,error:error.message},null,2));
    throw error;
  } finally {await fs.rm(temp,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    let file=process.argv[2];
    if(!file) {
      const root=path.resolve('reports/verified'),found=[];
      for(const e of await fs.readdir(root,{withFileTypes:true}))if(e.isDirectory()) {
        const p=path.join(root,e.name,'summary.json');
        try{if((await read(p)).contract==='multi-counter')found.push({p,time:(await fs.stat(p)).mtimeMs});}catch(e){if(e.code!=='ENOENT')throw e;}
      }
      found.sort((a,b)=>b.time-a.time);file=found[0]?.p;
      if(!file)throw Error('No multi-counter report found');
    }
    const result=await checkMulticircuit(file,process.argv[3]??path.join(os.homedir(),'.cache/nightport-native-verifier/target/release/nightport-native-verifier'));
    console.table(result.checks);console.log('PASS: 2 baselines and 4 cross-circuit rejection controls');
  } catch(e){console.error(e.message);process.exitCode=1;}
}
