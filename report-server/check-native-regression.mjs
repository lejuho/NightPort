import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { runNative } from './server.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const parse=b=>JSON.parse(b.toString().replace(/^\uFEFF/,''));
const project=path.resolve(process.argv[2]??'..');
const binary=process.argv[3]??path.join(os.homedir(),'.cache/nightport-native-verifier/target/release/nightport-native-verifier');
const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'nightport-cross-key-'));
try {
  const input=path.join(project,'verification-input'), original=path.join(project,'nightport-fixture-016');
  const baselineOutput=path.join(temporary,'baseline.json');
  const baseline=await runNative(binary,input,original,baselineOutput);
  const baselineReport=parse(await fs.readFile(baselineOutput));
  if(baseline.code!==0||baselineReport.status!=='PASS'||baselineReport.adapterVersion!==5||baselineReport.circuitId!=='increment') throw Error('기존 counter 회귀 검사 실패: '+JSON.stringify(baselineReport));
  console.log('PASS 기존 폰 counter 증명: 새 검증기로 재검증');
  const fixture=path.join(temporary,'fixture'), mixedInput=path.join(temporary,'input');
  await fs.mkdir(fixture);await fs.mkdir(mixedInput);
  const index=parse(await fs.readFile(path.join(input,'bundle-index.json')));
  for(const item of index.files){const to=path.join(fixture,item.path);await fs.mkdir(path.dirname(to),{recursive:true});await fs.copyFile(path.join(original,item.path),to);}
  await fs.copyFile(path.join(original,'manifest.json'),path.join(fixture,'manifest.json'));
  await fs.copyFile(path.join(input,'proven.tx.hex'),path.join(mixedInput,'proven.tx.hex'));
  const newKey=await fs.readFile(path.join(project,'nightport-fixture-paired/keys/advance.verifier'));
  const key=index.files.find(x=>x.role==='verifier-key');
  if(hash(newKey)===key.sha256) throw Error('두 컨트랙트의 키가 동일합니다.');
  await fs.writeFile(path.join(fixture,key.path),newKey);key.sha256=hash(newKey);key.bytes=newKey.length;
  await fs.writeFile(path.join(mixedInput,'bundle-index.json'),JSON.stringify(index));
  const wrongOutput=path.join(temporary,'wrong-key.json');
  const wrong=await runNative(binary,mixedInput,fixture,wrongOutput);
  const rejected=parse(await fs.readFile(wrongOutput));
  if(wrong.code===0||rejected.status!=='FAIL'||rejected.independentlyVerified!==false||!rejected.error?.includes('PROOF_VERIFICATION_FAILED')) throw Error('다른 키 거절 검사가 예상 지점에서 실패하지 않았습니다: '+JSON.stringify(rejected));
  console.log('PASS counter 증명 + paired-counter 키: 암호학적 검증에서 거절');
} catch(e) { console.error(e.message);process.exitCode=1; }
finally { await fs.rm(temporary,{recursive:true,force:true}); }
