import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export async function prepareFresh(destination,sourceRoot=root){
 if(!destination)throw Error('Usage: node scripts/prepare-bboard-fresh.mjs <new-project-directory>');
 const out=path.resolve(destination);
 const mapping=[['external/bboard/contract/src/bboard.compact','src/bboard.compact'],['external/bboard/LICENSE','LICENSE'],['external/bboard/UPSTREAM.json','UPSTREAM.json'],['external/bboard-onboarding/mobile.tests.json','mobile.tests.json'],['external/bboard-onboarding/witnesses.mjs','witnesses.mjs']];
 // Read all prerequisites before creating the destination. Never copy existing build output.
 const sources=await Promise.all(mapping.map(async([from,to])=>({from,to,data:await fs.readFile(path.join(sourceRoot,from))})));
 await fs.mkdir(out); // Deliberately fails for any existing destination, including an empty one.
 for(const {to,data} of sources){await fs.mkdir(path.dirname(path.join(out,to)),{recursive:true});await fs.writeFile(path.join(out,to),data,{flag:'wx'});}
 await fs.writeFile(path.join(out,'fresh-inputs.json'),JSON.stringify({schema:1,kind:'fresh-project-inputs',files:sources.map(({to,data})=>({path:to,sha256:createHash('sha256').update(data).digest('hex')})),note:'Copied pinned source and test adapter only. Compilation and mobile execution not yet performed.'},null,2)+'\n',{flag:'wx'});
 return out;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==3)throw Error('Usage: node scripts/prepare-bboard-fresh.mjs <new-project-directory>');console.log(await prepareFresh(process.argv[2]));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
