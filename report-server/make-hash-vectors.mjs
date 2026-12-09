import * as rt from '@midnight-ntwrk/compact-runtime';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const fieldHex=n=>{const b=Buffer.alloc(32);for(let i=0;i<32;i++){b[i]=Number(n&255n);n>>=8n;}if(n!==0n)throw Error('field too large');return b.toString('hex');};
export function hashVectors(){
  rt.checkRuntimeVersion('0.16.0');
  const rows=[];
  for(let i=0;i<64;i++){
    const count=[1,2,2,3,7,32,64][i%7];
    const fields=Array.from({length:count},(_,j)=>BigInt('0x'+createHash('sha256').update(`nightport-hash-v1/${i}/${j}`).digest('hex'))%(rt.MAX_FIELD+1n));
    if(i===0)fields[0]=0n;
    if(i===1){fields[0]=rt.MAX_FIELD;fields[1]=0n;}
    rows.push({request:{op:'transient',fields:fields.map(fieldHex)},expected:fieldHex(rt.transientHash(new rt.CompactTypeVector(count,rt.CompactTypeField),fields))});
  }
  for(let i=0;i<16;i++){
    const bytes=i===0?Buffer.alloc(32):i===1?Buffer.alloc(32,255):createHash('sha256').update(`nightport-degrade-v1/${i}`).digest();
    rows.push({request:{op:'degrade',bytes:bytes.toString('hex')},expected:fieldHex(rt.degradeToTransient(new Uint8Array(bytes)))});
  }
  return rows;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const file=process.argv[2];if(!file)throw Error('output JSON path required');
  await fs.mkdir(path.dirname(file),{recursive:true});
  await fs.writeFile(file,JSON.stringify(hashVectors(),null,2)+'\n');
  console.log('Generated 80 reference vectors using actual PC WASM crypto.');
}
