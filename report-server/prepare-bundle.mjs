import {assertionErrorProgram} from './assertion-errors.mjs';
import {initializationEnvironment,validateConstructorArity} from './initialization.mjs';
import {loadWitnessModule} from './witness-module.mjs';
import {compilerInfo,validateCompilerWitnesses} from './compiler-types.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {packCompiled} from './pack-compiled.mjs';
import {validateManifest} from './manifest-validation.mjs';

const readJson = async p => JSON.parse((await fs.readFile(p,'utf8')).replace(/^\uFEFF/,''));
export async function prepareBundle(managed, configFile, output) {
  managed=await fs.realpath(managed); output=path.resolve(output);
  const c=await readJson(configFile);
  if(c.schema!==1 || Object.keys(c).some(k=>!['schema','name','circuit','cases','blockTimeSecs','scenario','witnessModule','initialization','assertionErrors'].includes(k))) throw Error('테스트 설정 schema/필드가 올바르지 않습니다.');
  if(!Array.isArray(c.cases)||c.cases.length<1||c.cases.length>16)throw Error('cases는 1~16개입니다.');
  const info=await compilerInfo(path.join(managed,'compiler/contract-info.json'));
  for(const test of c.cases)validateCompilerWitnesses(info,test);
  const assertionBridge=assertionErrorProgram(c.assertionErrors,info.circuits.filter(x=>x.proof===true&&x.pure===false).map(x=>x.name));
  const initial=initializationEnvironment(c.initialization);
  validateConstructorArity(await fs.readFile(path.join(managed,'contract/index.js'),'utf8'),initial.constructorArgs);
  const witnessModule=await loadWitnessModule(c,configFile);
  // Reserve a new directory. Never merge with or overwrite an existing bundle.
  await fs.mkdir(path.dirname(output),{recursive:true});
  await fs.mkdir(output);
  const stage=await fs.mkdtemp(path.join(path.dirname(output),'.nightport-pack-'));
  try {
    let manifest;
    for(let i=0;i<c.cases.length;i++) {
      const target=path.join(stage,String(i));
      if(c.circuit !== undefined && c.circuit !== c.cases[i].circuit)throw Error('config.circuit and case circuit disagree; omit config.circuit for a multi-circuit suite');
      await packCompiled(managed,target,c.name,c.cases[i].circuit,null,(({ledgerAfter,privateAfter,...rest})=>rest)(c.cases[i]),witnessModule);
      const m=await readJson(path.join(target,'manifest.json'));
      if(!manifest)manifest=m;
    }
    manifest.cases=c.cases;
    if(c.assertionErrors)manifest.assertionErrors=c.assertionErrors;
    if(c.scenario)manifest.scenario=c.scenario;
    manifest.executionComparison={mode:'proof-data-v1'};
    Object.assign(manifest.environment,initial);
    manifest.environment.blockTimeSecs=c.blockTimeSecs??1788000600;
    validateManifest(manifest);
    for(const p of [manifest.contract.js,...manifest.contract.circuits.flatMap(c=>[c.prover,c.verifier,c.zkir])]) {
      const dest=path.join(output,p);await fs.mkdir(path.dirname(dest),{recursive:true});
      await fs.copyFile(path.join(stage,'0',p),dest);
    }
    if(assertionBridge)await fs.appendFile(path.join(output,manifest.contract.js),assertionBridge);
    await fs.writeFile(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2));
    return {manifest:path.join(output,'manifest.json'),cases:manifest.cases.length,executionComparison:'proof-data-v1'};
  } catch(e) {
    await fs.rm(output,{recursive:true,force:true});throw e;
  } finally {await fs.rm(stage,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const args=process.argv.slice(2);
    if(args.length!==3)throw Error('사용법: node prepare-bundle.mjs <managed 경로> <tests.json> <새 출력 폴더>');
    console.log(JSON.stringify(await prepareBundle(...args),null,2));
    console.log('번들 생성 완료. 회로 실행·증명은 serve 및 폰 실행 단계에서 수행합니다.');
  } catch(e){console.error(e.message);process.exitCode=1;}
}
