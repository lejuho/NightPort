import {resolveVerifier} from './verifier-install.mjs';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import {constants} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
export const ENV_HELP=`nightport doctor --environment [--transport usb|ngrok|origin] [--compile] [--json]
Checks the CURRENT shell environment. Run in the selected WSL distribution.
--compile requires Compact for source compilation; omit for an existing bundle.
Project check: nightport doctor --managed <directory> --tests <file> [--json]
환경 검사와 프로젝트 검사는 별도입니다. APK 호환성과 증명 성공은 보장하지 않습니다.`;
export function parseEnvironment(args){
 const o={transport:'usb',compile:false,json:false};const seen=new Set();
 for(let i=1;i<args.length;i++){const a=args[i];if(seen.has(a))throw Error('Duplicate option: '+a);seen.add(a);
  if(a==='--environment')continue;
  if(a==='--compile'){o.compile=true;continue;}if(a==='--json'){o.json=true;continue;}
  if(a==='--transport'&&['usb','ngrok','origin'].includes(args[i+1])){o.transport=args[++i];continue;}
  throw Error(ENV_HELP);
 }return o;
}
const probe=(exe,args)=>{const r=spawnSync(exe,args,{encoding:'utf8',timeout:5000,maxBuffer:32768,windowsHide:true,shell:false});return !r.error&&r.status===0;};
export async function environmentDoctor(o={},deps={}) {
 const run=deps.probe??probe,platform=deps.platform??process.platform,node=deps.node??process.versions.node;
 const checkFile=deps.checkFile??(async p=>{const s=await fs.stat(p);if(!s.isFile())throw Error();await fs.access(p,constants.X_OK);});
 const passed={
  node:['Node '+node+' meets the minimum version.','Node '+node+' 최소 버전 조건 충족.'],
  'execution-shell':['Linux execution shell confirmed.','Linux 실행 환경 확인.'],
  compact:['Compact command ran successfully. Required compiler version still needs compilation validation.','Compact 명령 실행 확인. 요구 버전은 실제 컴파일에서 확인합니다.'],
  ngrok:['ngrok command ran successfully. Authentication/connectivity checked at startup.','ngrok 명령 실행 확인. 인증·연결은 실제 시작 시 확인합니다.'],
  adb:['ADB command ran successfully. Device authorization and port forwarding are not checked here.','ADB 명령 실행 확인. 기기 인증·포트 전달은 여기서 검사하지 않았습니다.']
 };
 const checks=[];const add=(id,status,en,ko)=>{if(status==='PASS'&&passed[id])[en,ko]=passed[id];checks.push({id,status,en,ko});};
 add('node',Number(node.split('.')[0])>=22?'PASS':'FAIL','Node '+node+'; use Node 22 or later.','Node '+node+'; Node 22 이상을 사용하세요.');
 add('execution-shell',platform==='linux'?'PASS':'FAIL','Use Linux / the WSL distribution containing your tools.','도구가 설치된 Linux/WSL 배포판에서 실행하세요.');
 if(o.compile)add('compact',run('compact',['--version'])?'PASS':'FAIL','Compact must be on PATH. Install the compiler version required by your project.','Compact를 PATH에 등록하세요. 프로젝트가 요구하는 컴파일러 버전도 별도로 확인해야 합니다.');
 else add('compact','NOT_REQUIRED','Existing artifacts: no source compilation requested.','기존 산출물을 사용하므로 소스 컴파일은 요청하지 않았습니다.');
 const binary=await resolveVerifier();
 try{await checkFile(binary);add('native-verifier','PASS','Default verifier file is executable; binary compatibility is not tested.','기본 검증기 실행 파일 존재·권한 확인. 바이너리 호환성은 미검사입니다.');}
 catch{add('native-verifier','FAIL','Missing executable: '+binary+'. Run nightport setup or nightport verifier install --manifest <release.json>.','검증기 실행 파일이 없습니다: '+binary+'. nightport setup 또는 verifier install로 설치하세요.');}
 if(o.transport==='ngrok')add('ngrok',run('ngrok',['version'])?'PASS':'FAIL','ngrok must be on PATH. Authentication and tunnel connectivity are checked only at startup.','ngrok를 PATH에 등록하세요. 인증·터널 연결은 실제 시작 시 확인합니다.');
 if(o.transport==='usb')add('adb',run('adb',['version'])||run('adb.exe',['version'])?'PASS':'WARN','ADB command lookup only. Windows wrapper may use an SDK path; it checks device authorization and reverse forwarding.','ADB 명령 검색만 수행합니다. Windows 래퍼는 SDK 경로를 사용할 수 있으며 기기 인증·포트 전달을 검사합니다.');
 if(o.transport==='origin')add('https-tunnel','NOT_CHECKED','Bring an HTTPS tunnel to port 8787; reachability is not tested.','8787 포트로 연결되는 HTTPS 터널을 준비하세요. 접근 가능 여부는 미검사입니다.');
 return {schema:1,kind:'environment-check',status:checks.some(c=>c.status==='FAIL')?'BLOCKED':'PREREQUISITES_CHECKED',transport:o.transport??'usb',compile:!!o.compile,checks,execution:'NOT_RUN',proofVerification:'NOT_RUN',deviceCompatibility:'NOT_CHECKED'};
}
export function formatEnvironment(r,lang='en'){return [(lang==='ko'?'NightPort 환경 검사':'NightPort environment check'),...r.checks.map(c=>`${c.status} ${c.id}: ${c[lang==='ko'?'ko':'en']}`),r.status,lang==='ko'?'APK 호환성·회로 실행·증명은 미검사입니다.':'APK compatibility, circuit execution and proofs are not checked.'].join('\n');}
