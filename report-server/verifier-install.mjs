import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
export const VERIFIER_HELP=`nightport verifier install --manifest <release.json> [--asset <local-binary>]
nightport verifier status
Install a pinned Linux x64 verifier from a trusted local release manifest.
Without --asset, download its HTTPS URL. Check size and SHA256 before installation.
No npm postinstall, uploads or proof verification. Review the release source before installing.`;
const cache=()=>path.join(os.homedir(),'.local/share/nightport/verifiers');
export const legacyVerifier=()=>path.join(os.homedir(),'.cache/nightport-native-verifier/target/release/nightport-native-verifier');
export async function resolveVerifier(){
 if(process.env.NIGHTPORT_NATIVE_VERIFIER)return path.resolve(process.env.NIGHTPORT_NATIVE_VERIFIER);
 let pointer;try{pointer=JSON.parse(await fs.readFile(path.join(cache(),'current.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return legacyVerifier();throw e;}
 const a=validateAsset(pointer);const binary=path.join(cache(),a.sha256,'nightport-native-verifier');
 await verifyBytes(await fs.readFile(binary),a);return binary;
}
export function validateAsset(m){
 if(m.schema!==1||m.platform!=='linux-x64'||!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(m.version)||! /^[a-f0-9]{64}$/.test(m.sha256)||!Number.isSafeInteger(m.bytes)||m.bytes<4||m.bytes>256*1024*1024)throw Error('Invalid verifier manifest');
 return m;
}
export async function verifyBytes(bytes,m){
 if(bytes.length!==m.bytes||createHash('sha256').update(bytes).digest('hex')!==m.sha256)throw Error('Verifier size/SHA256 mismatch');
 if(bytes[0]!==0x7f||bytes.subarray(1,4).toString()!=='ELF'||bytes[4]!==2||bytes[5]!==1||bytes.readUInt16LE(18)!==62)throw Error('Expected Linux x64 ELF binary');
}
export async function installVerifier(m,{asset,root=cache(),platform=process.platform,arch=process.arch,fetcher=fetch}={}){
 validateAsset(m);if(platform!=='linux'||arch!=='x64')throw Error('Supported verifier platform: Linux/WSL x64');
 let data;
 if(asset){const st=await fs.stat(asset);if(st.size!==m.bytes)throw Error('Verifier size mismatch');data=await fs.readFile(asset);}
 else {
  const u=new URL(m.url);if(u.protocol!=='https:'||u.username||u.password)throw Error('Verifier download requires HTTPS');
  const r=await fetcher(u,{signal:AbortSignal.timeout(120000)});if(!r.ok||new URL(r.url).protocol!=='https:')throw Error('Verifier download failed');
  const chunks=[];let size=0;for await(const chunk of r.body){size+=chunk.length;if(size>m.bytes){await r.body.cancel?.().catch(()=>{});throw Error('Verifier download too large');}chunks.push(chunk);}data=Buffer.concat(chunks);
 }
 await verifyBytes(data,m);
 const directory=path.join(root,m.sha256);await fs.mkdir(directory,{recursive:true});
 const binary=path.join(directory,'nightport-native-verifier');
 try{await fs.writeFile(binary,data,{flag:'wx',mode:0o755});}catch(e){if(e.code!=='EEXIST')throw e;await verifyBytes(await fs.readFile(binary),m);}
 await fs.chmod(binary,0o755);
 const temp=path.join(root,'current-'+randomUUID()+'.json');
 try{await fs.writeFile(temp,JSON.stringify(m,null,2),{flag:'wx',mode:0o600});await fs.rename(temp,path.join(root,'current.json'));}finally{await fs.rm(temp,{force:true});}
 return {status:'INSTALLED',binary,version:m.version,sha256:m.sha256,verification:'checksum-only; run a mobile proof session to validate compatibility'};
}
export async function verifierCli(args){
 if(args[0]==='status'&&args.length===1){const binary=await resolveVerifier();await fs.access(binary);console.log(JSON.stringify({binary,status:'PRESENT',compatibility:'NOT_CHECKED'},null,2));return;}
 if(args.shift()!=='install')throw Error(VERIFIER_HELP);
 const opt={};while(args.length){const k=args.shift();if(!['--manifest','--asset'].includes(k)||opt[k]||!args.length||args[0].startsWith('--'))throw Error(VERIFIER_HELP);opt[k]=args.shift();}
 if(!opt['--manifest'])throw Error(VERIFIER_HELP);
 const m=JSON.parse(await fs.readFile(opt['--manifest'],'utf8'));console.log(JSON.stringify(await installVerifier(m,{asset:opt['--asset']}),null,2));
}
