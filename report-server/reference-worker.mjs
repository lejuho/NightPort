import {decodeInitialization} from './initialization.mjs';
import {observeAssertions} from './assertions.mjs';
import {executeScenarioV2} from './scenario-v2.mjs';
import {applyWitness} from './witness-policy.mjs';
import {readLedger,assertLedger} from './scenario.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {validateManifest} from './manifest-validation.mjs';
import {validateInputs} from './typed-inputs.mjs';
import {canonical} from './execution-comparison.mjs';

function decode(v) {
  switch(v.kind){
    case 'string':return v.value;
    case 'field':
    case 'uint64':return BigInt(v.value);
    case 'boolean':return v.value;
    case 'bytes':return new Uint8Array(Buffer.from(v.hex,'hex'));
    case 'array':return v.items.map(decode);
    case 'struct':return Object.fromEntries(Object.entries(v.fields).map(([k,x])=>[k,decode(x)]));
    default:throw Error('지원하지 않는 입력');
  }
}
// Fail closed for opaque state encodings. Do not silently omit transcript fields.
function jsonValue(v) {
  if(typeof v==='bigint')return v.toString();
  if(v instanceof Uint8Array)return Array.from(v);
  if(Array.isArray(v))return v.map(jsonValue);
  if(v===null||['string','boolean','number'].includes(typeof v))return v;
  if(v&&typeof v==='object') {
    if('__wbg_ptr' in v)throw Error('지원하지 않는 WASM 객체 직렬화');
    return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,jsonValue(x)]));
  }
  throw Error('지원하지 않는 proofData 값');
}
function stateValue(v) {
  if(typeof v==='string')v=JSON.parse(v);
  if(!v||typeof v!=='object')throw Error('지원하지 않는 push 상태 인코딩');
  if(v.tag)return jsonValue(v);
  if(v.type==='null')return {tag:'null'};
  if(v.type==='cell')return {tag:'cell',content:jsonValue(v.value)};
  if(v.type==='array')return {tag:'array',content:v.items.map(stateValue)};
  throw Error('지원하지 않는 push 상태 인코딩');
}
export function normalizeProofData(p) {
  if(!p||!Array.isArray(p.publicTranscript)||!Array.isArray(p.privateTranscriptOutputs))throw Error('runtime proofData 형식 불일치');
  const transcript=p.publicTranscript.map(op=>{
    if(op&&typeof op==='object'&&op.push)return {push:{storage:op.push.storage,value:stateValue(op.push.value)}};
    if(op&&typeof op==='object'&&op.idx)return {idx:{...jsonValue(op.idx),pushPath:op.idx.pushPath??false}};
    return jsonValue(op);
  });
  return {input:jsonValue(p.input),output:jsonValue(p.output),public_transcript:transcript,private_transcript_outputs:jsonValue(p.privateTranscriptOutputs)};
}
export async function executeReference(fixture, runtime) {
  const m=JSON.parse(await fs.readFile(path.join(fixture,'manifest.json'),'utf8'));validateManifest(m);
  if(!m.scenario&&m.cases.length!==1)throw Error('reference는 단일 케이스만 실행합니다.');
  runtime.checkRuntimeVersion('0.16.0');
  let t=m.cases[0];const e=m.environment;validateInputs(t);
  const source=await fs.readFile(path.join(fixture,m.contract.js),'utf8');
  const rt={...runtime,createCircuitContext:(...a)=>{a[6]=e.blockTimeSecs;return runtime.createCircuitContext(...a);}};
  const context=vm.createContext({__compactRuntime:rt,Uint8Array,ArrayBuffer});
  new vm.Script(`Date.now=()=>${e.blockTimeSecs}*1000; Math.random=()=>{throw Error('Nondeterministic randomness is unsupported')};\n${source}\n;globalThis.__contract=Contract;globalThis.__ledger=ledger;`).runInContext(context,{timeout:10000});
  let active=t, lastPrivate;
  const witnesses=Object.fromEntries(Object.entries(t.witnesses).map(([name])=>[name,(ctx,...args)=>{
    const spec=active.witnesses[name];
    if(spec.kind==='module'&&typeof context.__nightportInvokeModuleWitness!=='function')throw Error('Pack the witness module with the current CLI first');
    const r=spec.kind==='module'?context.__nightportInvokeModuleWitness(spec.export,ctx,args):applyWitness(spec,ctx.privateState);
    lastPrivate=r[0];return r;
  }]));
  const contract=new context.__contract(witnesses);
  // Public API constructs the native runtime's coin-key representation.
  const initial=decodeInitialization(e);
  const init=await contract.initialState(runtime.createConstructorContext(initial.privateState,e.coinPublicKeyHex),...initial.args);
  let ctx=rt.createCircuitContext(e.contractAddress,e.coinPublicKeyHex,init.currentContractState,init.currentPrivateState);
  if(m.scenario?.mode==='sequential-v2')return executeScenarioV2({m,rt,contract,ledger:context.__ledger,ctx,decode,normalizeProofData,
    activate:step=>{active=step;lastPrivate=undefined;},privateState:()=>lastPrivate});
  if(m.scenario){
    const steps=[];
    for(const step of m.cases){
      active=step;validateInputs(step);
      const before=readLedger(context.__ledger,ctx.currentQueryContext.state,m.scenario.fields);
      const r=await contract.impureCircuits[step.circuit](ctx,...step.args.map(decode));
      const after=readLedger(context.__ledger,r.context.currentQueryContext.state,m.scenario.fields);
      assertLedger(after,step.ledgerAfter);
      steps.push({schema:1,outcome:'success',runtime:'0.16.0',proofData:normalizeProofData(r.proofData),ledger:{before,after},...observeAssertions(step.expect,r,context.__ledger,r.context.currentQueryContext.state)});
      ctx=rt.createCircuitContext(e.contractAddress,e.coinPublicKeyHex,r.context.currentQueryContext.state,r.context.currentPrivateState);
    }
    return {schema:1,mode:'sequential-v1',steps};
  }
  let result;
  try {result=await contract.impureCircuits[t.circuit](ctx,...t.args.map(decode));}
  catch(error){
    const match=/^failed assert: (NIGHTPORT_[A-Z0-9_]{1,80})$/.exec(error.message??'');
    if(error.name==='CompactError'&&match)return {schema:1,outcome:'error',stage:'execute',errorCode:match[1],runtime:'0.16.0'};
    throw error;
  }
  return {schema:1,outcome:'success',proofData:normalizeProofData(result.proofData),runtime:'0.16.0',...observeAssertions(t.expect,result,context.__ledger,result.context.currentQueryContext.state)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [fixture,output]=process.argv.slice(2);
  try {
    const runtime=await import('@midnight-ntwrk/compact-runtime');
    const result=await executeReference(fixture,runtime);
    const repeated=await executeReference(fixture,runtime);
    if(canonical(result)!==canonical(repeated))throw Error('PC 기준 실행이 재현되지 않습니다.');
    await fs.writeFile(output,JSON.stringify(result),{mode:0o600});
  }
  catch(error){console.error(error.stack??String(error));process.exitCode=1;}
}
