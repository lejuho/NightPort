import {writeFile} from 'node:fs/promises';
import path from 'node:path';
export function requirements(index){
 const features=['typed-values-v1','compact-bridges-alpha05-v1'];
 if(index.cases.length>1)features.push('suite-v1');
 if(index.scenario)features.push(index.scenario.mode);
 if(index.witnessModule)features.push('portable-witness-v1');
 if(index.cases.some(c=>c.expect?.result!==undefined||c.expect?.ledger!==undefined))features.push('assertions-v1');
 if(index.environment.constructorArgs?.length||typeof index.environment.initialPrivateState==='object')features.push('typed-initialization-v1');
 return {compatibility:index.compatibility,features:[...new Set(features)].sort()};
}
export function evaluatePreflight(index,hash,body){
 const required=requirements(index),errors=[];
 if(body?.bundleHash!==hash)errors.push('BUNDLE_HASH_MISMATCH');
 const app=body?.capabilities;
 if(app?.schema!==1||!Array.isArray(app.features)||app.features.length>64||app.features.some(f=>typeof f!=='string'||f.length>80))errors.push('INVALID_CAPABILITIES');
 else {
  for(const [k,v] of Object.entries(required.compatibility))if(app.compatibility?.[k]!==v)errors.push('VERSION_MISMATCH: '+k+' requires '+v);
  for(const f of required.features)if(!app.features.includes(f))errors.push('MISSING_FEATURE: '+f);
 }
 return {schema:1,status:errors.length?'BLOCKED':'READY_FOR_EXECUTION',bundleHash:hash,required,errors,
  trust:'app-declared capabilities; not attestation',proofVerification:'NOT_RUN'};
}
export async function preflightRequest(req,index,hash,sessionDir){
 if(req.headers['content-type']?.split(';')[0]!=='application/json')return {code:400,body:{error:'JSON required'}};
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>16384)return {code:413,body:{error:'Preflight request too large'}};chunks.push(Buffer.from(chunk));}
 let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return {code:400,body:{error:'Invalid JSON'}};}
 const result=evaluatePreflight(index,hash,body);
 // Diagnostics only; never turns a proof or test result into PASS.
 await writeFile(path.join(sessionDir,'device-preflight.json'),JSON.stringify({receivedAt:new Date().toISOString(),...result,capabilities:body.capabilities??null,measurement:body.measurement??null},null,2));
 return {code:200,body:result};
}
