import fs from 'node:fs/promises';
import vm from 'node:vm';
import * as rt from '@midnight-ntwrk/compact-runtime';
// Read the exact SDK runtime asset from mergeDebugAssets, not an online version.
const file=process.argv[2];
if(!file)throw Error('Usage: node check-membership-runtime.mjs <compact-runtime-iife.js>');
const ctx=vm.createContext({Uint8Array,ArrayBuffer,
  __native_bigIntToValue:hex=>JSON.stringify(rt.bigIntToValue(BigInt('0x'+hex)).map(x=>Array.from(x))),
  __native_valueToBigInt:raw=>rt.valueToBigInt(JSON.parse(raw).map(x=>new Uint8Array(x))).toString()});
new vm.Script(await fs.readFile(file,'utf8')+'\n;globalThis.r=__compactRuntime;').runInContext(ctx);
const problems=[];
try {ctx.r.transientHash(new ctx.r.CompactTypeVector(2,ctx.r.CompactTypeField),[1n,2n]);}
catch(e){problems.push('transientHash: '+e.message);}
try {
  const input=new Uint8Array(32).fill(255);
  const actual=ctx.r.degradeToTransient(input),expected=rt.degradeToTransient(input);
  if(actual!==expected)problems.push('degradeToTransient: SDK result differs from runtime 0.16.0');
}catch(e){problems.push('degradeToTransient: '+e.message);}
for(const p of problems)console.log('BLOCKED '+p);
console.log('Static SDK runtime probe; does not generate a proof.');
if(problems.length)process.exitCode=2;
