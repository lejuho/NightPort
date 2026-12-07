import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export async function runReference(fixture,output) {
  const worker=fileURLToPath(new URL('./reference-worker.mjs',import.meta.url));
  await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['--max-old-space-size=512',worker,path.resolve(fixture),path.resolve(output)],{shell:false,stdio:['ignore','ignore','pipe']});
    let diagnostic='',timedOut=false;child.stderr.on('data',b=>{diagnostic=(diagnostic+b.toString()).slice(-8192);});
    const timer=setTimeout(()=>{timedOut=true;child.kill('SIGKILL');},30000);
    child.on('error',e=>{clearTimeout(timer);reject(e);});
    child.on('close',code=>{clearTimeout(timer);if(timedOut)reject(Error('PC 기준 실행 30초 초과'));else if(code!==0)reject(Error('PC 기준 실행 실패: '+diagnostic));else resolve();});
  });
  return JSON.parse(await readFile(output,'utf8'));
}
