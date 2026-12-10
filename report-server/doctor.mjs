import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {initializationEnvironment,validateConstructorArity} from './initialization.mjs';
import {validateCompilerArguments,validateCompilerWitnesses} from './compiler-types.mjs';
import {loadWitnessModule} from './witness-module.mjs';

export const DOCTOR_HELP='nightport doctor --managed <compiled-directory> --tests <tests.json> [--json]\nStatic preflight using the existing packer. No contract execution, device access or proof generation.\nExit 0: ready for device testing; exit 1: blocked. This does not certify APK compatibility.\nUse --lang ko for Korean guidance.';
export async function doctor(opt, {inspectManaged,packProject}) {
  const checks=[];
  async function check(id,fn){try{const detail=await fn();checks.push({id,status:'PASS',detail});return true;}catch(e){checks.push({id,status:'FAIL',detail:e.message});return false;}}
  let info,config;
  const inspected=await check('artifacts-and-versions',async()=>{
    info=await inspectManaged(opt.managed);
    const empty=info.files.filter(f=>f.bytes===0);if(empty.length)throw Error('Empty artifacts: '+empty.map(f=>f.path).join(', '));
    return `${info.compiler} / ${info.runtime}; ${info.circuits.length} proof circuits; ${info.files.length} files`;
  });
  const configured=await check('test-settings',async()=>{
    config=JSON.parse((await fs.readFile(path.resolve(opt.tests),'utf8')).replace(/^\uFEFF/,''));
    if(config.schema!==1||!Array.isArray(config.cases)||config.cases.length<1||config.cases.length>16)throw Error('Expected schema 1 and 1..16 test cases');
    return `${config.cases.length} cases`;
  });
  if(inspected&&configured){
    await check('initialization',async()=>{
      const initial=initializationEnvironment(config.initialization);
      validateConstructorArity(await fs.readFile(path.join(info.managed,'contract/index.js'),'utf8'),initial.constructorArgs);
      return 'Typed initialization and constructor arity checked; exact constructor types require execution';
    });
    for(const [i,c] of config.cases.entries())await check(`case-${i}-arguments-and-witnesses`,async()=>{
      const circuit=info.circuits.find(x=>x.name===c.circuit);if(!circuit)throw Error('Unknown circuit: '+c.circuit);
      validateCompilerArguments(circuit,c);validateCompilerWitnesses(info,c);
      return `${c.id}: ${c.circuit}`;
    });
    await check('witness-module',async()=>{
      const module=await loadWitnessModule(config,path.resolve(opt.tests));
      return module?'Source syntax checked without execution; exported functions and return values require execution':'No portable witness module requested';
    });
    if(!checks.some(c=>c.status==='FAIL'))await check('packer-preflight',async()=>{
      // Use the actual packer, in an owned disposable directory. Never run generated JS.
      const temp=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-doctor-'));
      try{await packProject({...opt,out:path.join(temp,'bundle')});return 'Existing packer and manifest validation passed; temporary artifacts removed';}
      finally{await fs.rm(temp,{recursive:true,force:true});}
    });
  }
  const blocked=checks.some(c=>c.status==='FAIL');
  return {schema:1,status:blocked?'BLOCKED':'READY_FOR_DEVICE_TEST',checks,
    deviceCompatibility:'NOT_CHECKED',execution:'NOT_RUN',proofVerification:'NOT_RUN',
    notChecked:['Installed APK version and runtime bridges','Runtime witness exports and behavior','Exact constructor parameter types','Prover/verifier key correctness and source reproducibility','Device memory and proving time','On-chain state transitions, signatures and fees']};
}
export function formatDoctor(report,lang='en'){
  const ko=lang==='ko';
  const lines=[ko?'NightPort 실행 전 검사':'NightPort preflight',...report.checks.map(c=>`${c.status} ${c.id}: ${c.detail}`),'',report.status];
  lines.push(ko?'APK·브리지 호환성, 회로 실행과 증명은 아직 확인하지 않았습니다.':'APK/bridge compatibility, execution and proofs have not been checked.');
  lines.push(ko?'미확인 항목:':'Not checked:',...report.notChecked.map(x=>'  - '+x));
  lines.push(report.status==='BLOCKED'?(ko?'FAIL 항목을 수정한 뒤 다시 실행하세요.':'Fix FAIL items and rerun.'):(ko?'다음: nightport pack → nightport run → 새 QR 스캔 → 보고서 확인':'Next: nightport pack → nightport run → scan a new QR → inspect the report'));
  return lines.join('\n');
}
