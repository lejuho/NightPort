import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';

export const COMPILE_HELP=`nightport compile --source <contract.compact> --managed <new-output-directory>
Run the installed Compact compiler with pinned version 0.31.0. Linux/WSL only.
Install Compact and version 0.31.0 first. This does not install a compiler.
Paths are relative to the current directory. Existing output is never reused.
After success: inspect → init → edit TODOs → doctor → pack → run.`;
export function compileOptions(args){
 const opt={};
 for(let i=0;i<args.length;i++){
  const key=args[i];
  if(!['--source','--managed'].includes(key)||opt[key]||!args[i+1]||args[i+1].startsWith('--'))throw Error(COMPILE_HELP);
  opt[key]=args[++i];
 }
 if(!opt['--source']||!opt['--managed'])throw Error(COMPILE_HELP);
 return {source:path.resolve(opt['--source']),managed:path.resolve(opt['--managed'])};
}
export async function compileContract({source,managed},{platform=process.platform,launch=spawn}={}){
 if(platform!=='linux')throw Error('Run nightport compile in Linux/WSL.');
 if(!(await fs.stat(source)).isFile())throw Error('Compact source must be a file.');
 // Reserve the new directory atomically. Failed compiler output is retained for inspection.
 await fs.mkdir(path.dirname(managed),{recursive:true});
 await fs.mkdir(managed,{recursive:false});
 let child;
 try{child=launch('compact',['compile','+0.31.0',source,managed],{stdio:'inherit',shell:false});}
 catch(e){throw Error('Could not start Compact: '+e.message);}
 const stop=()=>child.kill('SIGTERM');
 process.on('SIGINT',stop);process.on('SIGTERM',stop);
 try{
  const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code)=>resolve(code??1));});
  if(code!==0)throw Error('Compact compilation failed (exit '+code+'). Inspect the output and retry with a new directory.');
  await fs.access(path.join(managed,'compiler','contract-info.json'));
  console.log('Compiled: '+managed);
 }catch(e){if(e.code==='ENOENT')throw Error('Compact or compiled metadata not found. Install Compact 0.31.0 and check compiler output.');throw e;}
 finally{process.off('SIGINT',stop);process.off('SIGTERM',stop);}
}
export async function compileCli(args){await compileContract(compileOptions(args));}
