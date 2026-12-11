import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {installVerifier} from './verifier-install.mjs';
import {prepareUsb} from './usb-connection.mjs';
import {environmentDoctor,formatEnvironment} from './environment-doctor.mjs';

const base='https://github.com/lejuho/NightPort/releases/download/v0.6.1-rc.2/';
export const RELEASE_ASSETS={
  verifier:{name:'verifier-release.json',bytes:287,sha256:'7a9d0dc247c7832376231d139fff79a3433d878df6730dee295380b6c501f313'},
  example:{name:'nightport-bboard-example-0.6.1-rc.2.tar.gz',bytes:5632862,sha256:'d4801a35f88ecd638dff6194980ff756f1dae588f4aa2c41fe944dce3a0cc162'},
  apk:{name:'nightport-0.6.1-rc.2.apk',bytes:163957316,sha256:'da08965baccf6f9147debf2bd199d6c97a49963b8ac1d46dbdeec3da26e16c4d'}
};
export const SETUP_HELP=`nightport setup [--usb | --ngrok | --origin https://host] [--serial DEVICE] [--install-apk]
nightport quickstart [--usb | --ngrok | --origin https://host] [--serial DEVICE] [--install-apk]
Default: USB. setup installs the pinned verifier, unpacks the public BBoard example and checks the environment.
quickstart continues to the QR session; results appear in the same terminal.
--install-apk explicitly installs/updates the signed release APK over USB (adb install -r).
No uninstall, Rust build, Compact install, npm postinstall or automatic ngrok login.
Node 22+, Linux x64 and platform-tools (USB) or configured ngrok are prerequisites.
Without --install-apk, install the release APK on the phone first.
검증기·예제 준비와 환경 점검을 통합합니다. APK 설치는 --install-apk로 명시하며 앱을 자동 삭제하지 않습니다.`;
export function setupOptions(args) {
  const opt={transport:'usb',installApk:false},seen=new Set();let connection=false;
  for(let i=0;i<args.length;i++) {
    const k=args[i];if(seen.has(k))throw Error('Duplicate option: '+k);seen.add(k);
    if(['--usb','--ngrok','--origin'].includes(k)) {
      if(connection)throw Error('Choose one connection');connection=true;opt.transport=k.slice(2);
      if(k==='--origin') {const value=args[++i];if(!value)throw Error(SETUP_HELP);const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Expected an HTTPS origin');opt.origin=u.origin;}
    }else if(k==='--install-apk')opt.installApk=true;
    else if(k==='--serial'){if(!args[i+1]||args[i+1].startsWith('--'))throw Error(SETUP_HELP);opt.serial=args[++i];}
    else throw Error(SETUP_HELP);
  }
  if(opt.serial&&opt.transport!=='usb'&&!opt.installApk)throw Error('--serial needs USB or --install-apk');
  return opt;
}
async function verifyFile(file,asset) {
  const stat=await fs.lstat(file);if(!stat.isFile()||stat.size!==asset.bytes)throw Error('Asset size/type mismatch: '+asset.name);
  const h=createHash('sha256'),handle=await fs.open(file,'r');
  try{for await(const chunk of handle.createReadStream())h.update(chunk);}finally{await handle.close();}
  if(h.digest('hex')!==asset.sha256)throw Error('Asset SHA256 mismatch: '+asset.name);
}
export async function downloadPinned(asset,directory,fetcher=fetch) {
  await fs.mkdir(directory,{recursive:true});
  const file=path.join(directory,asset.name);
  try{await verifyFile(file,asset);return file;}catch(e){if(e.code!=='ENOENT')throw e;}
  const response=await fetcher(base+asset.name,{signal:AbortSignal.timeout(300000)});
  if(!response.ok||new URL(response.url).protocol!=='https:')throw Error('HTTPS download failed: '+asset.name);
  const temp=path.join(directory,'.download-'+randomUUID()),handle=await fs.open(temp,'wx',0o600);
  try {
    let bytes=0;
    for await(const chunk of response.body){bytes+=chunk.length;if(bytes>asset.bytes)throw Error('Asset exceeds expected size');await handle.writeFile(chunk);}
    await handle.close();await verifyFile(temp,asset);
    // Publish without replacing an existing cache entry, even if another setup raced us.
    try{await fs.link(temp,file);}catch(e){if(e.code!=='EEXIST')throw e;await verifyFile(file,asset);}
    return file;
  }finally{await handle.close();await fs.rm(temp,{force:true});}
}
const execute=(exe,args)=>{
  const r=spawnSync(exe,args,{encoding:'utf8',timeout:180000,maxBuffer:1024*1024,shell:false,windowsHide:true});
  if(r.error||r.status!==0)throw Error(`${exe}: ${r.error?.message??r.stderr?.trim()??'command failed'} ${r.stdout?.trim()??''}`);
  return r.stdout.trim();
};
export function installApk(adb,serial,apk,{run=execute,platform=process.platform}={}) {
  const target=platform==='linux'&&/\.exe$/i.test(adb)?run('wslpath',['-w',apk]):apk;
  const result=run(adb,['-s',serial,'install','-r',target]);
  if(!/\bSuccess\b/.test(result))throw Error('APK installation was not confirmed: '+result);
  return result;
}
export async function setup(opt,{root=path.resolve(process.env.NIGHTPORT_DATA_DIR??path.join(os.homedir(),'.local/state/nightport')),log=console.log,
  platform=process.platform,arch=process.arch,download=downloadPinned,install=installVerifier,usb=prepareUsb,run=execute,doctor=environmentDoctor}={}) {
  if(platform!=='linux'||arch!=='x64')throw Error('Run setup in Linux x64 / WSL Ubuntu 24.04.');
  if(Number(process.versions.node.split('.')[0])<22)throw Error('Node.js 22+ required');
  const cache=path.join(root,'downloads','v0.6.1-rc.2');
  log('1/4 Verifier / 검증기 설치');
  const manifest=JSON.parse(await fs.readFile(await download(RELEASE_ASSETS.verifier,cache),'utf8'));
  const verifier=await install(manifest);log('VERIFIER_READY '+verifier.version);
  log('2/4 BBoard example / 예제 준비');
  const archive=await download(RELEASE_ASSETS.example,cache);
  const examples=path.join(root,'examples');await fs.mkdir(examples,{recursive:true});
  // A fresh extraction prevents a previously edited example being reused silently.
  const extracted=await fs.mkdtemp(path.join(examples,'bboard-'));
  await run('tar',['-xzf',archive,'-C',extracted]);
  const bundle=path.join(extracted,'nightport-bboard-example','bundle','manifest.json');await fs.access(bundle);
  log('3/4 Android app / Android 앱');
  let connection;
  if(opt.transport==='usb'||opt.installApk)connection=usb({serial:opt.serial});
  if(opt.installApk) {
    const apk=await download(RELEASE_ASSETS.apk,cache);
    try{installApk(connection.adb,connection.serial,apk,{run,platform});}
    catch(e){throw Error(e.message+'\nAPK install failed. Existing app was not uninstalled. Debug/release signature conflicts require a manual decision about app data. / 기존 앱은 삭제하지 않았습니다.');}
    log('APK_INSTALLED');
  }else log('Use the installed release APK. First install: add --install-apk with a USB connection. / 최초 설치는 USB 연결 후 --install-apk를 추가하세요.');
  log('4/4 Environment / 환경 점검');
  const readiness=await doctor({transport:opt.transport,compile:false});log(formatEnvironment(readiness,process.env.NIGHTPORT_LANG??'en'));
  if(readiness.status==='BLOCKED')throw Error('Environment check blocked startup / FAIL 항목을 해결하세요.');
  log('SETUP_READY — installation checks only; no proof verified / 설치 점검 완료, 증명 검증 전');
  return {manifest:bundle,serial:opt.transport==='usb'?connection?.serial:undefined};
}
export async function setupCli(command,args,main) {
  const opt=setupOptions(args),ready=await setup(opt);
  const flags=opt.transport==='usb'?['--usb',...(ready.serial?['--serial',ready.serial]:[])]:opt.transport==='origin'?['--origin',opt.origin]:[];
  if(command==='quickstart')return main(['run','--manifest',ready.manifest,...flags]);
  console.log('Next / 다음: nightport run --manifest '+JSON.stringify(ready.manifest)+' '+flags.join(' '));
}
