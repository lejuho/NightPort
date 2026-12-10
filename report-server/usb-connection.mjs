import {spawnSync} from 'node:child_process';
import path from 'node:path';
const execute=(exe,args)=>{const r=spawnSync(exe,args,{encoding:'utf8',timeout:15000,maxBuffer:65536,windowsHide:true,shell:false});return {ok:!r.error&&r.status===0,stdout:r.stdout??''};};
export function parseDevices(output){return String(output).split(/\r?\n/).map(s=>s.trim().split(/\s+/)).filter(a=>a.length>=2&&['device','offline','unauthorized','no'].includes(a[1])).map(a=>({serial:a[0],state:a[1]}));}
export function adbCandidates({env=process.env,platform=process.platform,run=execute}={}){
 if(env.NIGHTPORT_ADB)return [env.NIGHTPORT_ADB];
 const names=[];
 if(env.WSL_DISTRO_NAME){
  names.push('adb.exe');
  const win=run('powershell.exe',['-NoProfile','-NonInteractive','-Command',"[Console]::Write([IO.Path]::Combine([Environment]::GetFolderPath('LocalApplicationData'),'Android','Sdk','platform-tools','adb.exe'))"]);
  if(win.ok&&win.stdout.trim()){
   const converted=run('wslpath',['-u',win.stdout.trim()]);
   if(converted.ok&&converted.stdout.trim())names.push(converted.stdout.trim());
  }
 }
 for(const sdk of [env.ANDROID_HOME,env.ANDROID_SDK_ROOT])if(sdk)names.push(path.join(sdk,'platform-tools',platform==='win32'?'adb.exe':'adb'));
 names.push(platform==='win32'?'adb.exe':'adb');
 return [...new Set(names)];
}
export function prepareUsb({serial=process.env.NIGHTPORT_DEVICE_SERIAL,port=8787,...discovery}={}){
 const run=discovery.run??execute;
 if(serial&&(typeof serial!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(serial)))throw Error('Invalid Android serial');
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid USB port');
 const candidates=adbCandidates({...discovery,run});let available=false,observed=[];
 for(const adb of candidates){
  const result=run(adb,['devices']);if(!result.ok)continue;available=true;
  const all=parseDevices(result.stdout);observed.push(...all);
  const ready=all.filter(d=>d.state==='device'&&(!serial||d.serial===serial));
  if(!ready.length)continue;
  if(ready.length>1)throw Error('Multiple devices: '+ready.map(d=>d.serial).join(', ')+'. Use --usb --serial <serial> / 기기를 지정하세요.');
  const chosen=ready[0].serial,endpoint=`tcp:${port}`;
  if(!run(adb,['-s',chosen,'reverse',endpoint,endpoint]).ok)throw Error('ADB reverse failed / USB 포트 전달 실패. Check the USB cable and debugging permission.');
  const listed=run(adb,['-s',chosen,'reverse','--list']);
  if(!listed.ok||!listed.stdout.split(/\r?\n/).some(l=>{const a=l.trim().split(/\s+/);return a.at(-2)===endpoint&&a.at(-1)===endpoint;}))throw Error('ADB reverse mapping was not confirmed / 포트 전달 확인 실패');
  return {adb,serial:chosen,port,status:'USB_READY'};
 }
 if(!available)throw Error('ADB not found. Install Android platform-tools or set NIGHTPORT_ADB to the full adb executable path. / ADB 실행 파일을 찾지 못했습니다.');
 const selected=observed.filter(d=>!serial||d.serial===serial);
 if(selected.some(d=>d.state==='unauthorized'))throw Error('Unlock the phone and allow USB debugging / 폰에서 USB 디버깅을 허용하세요.');
 if(selected.some(d=>d.state==='offline'))throw Error('Android device offline / USB를 다시 연결하고 기기 상태를 확인하세요.');
 throw Error('No authorized Android device'+(serial?' matching '+serial:'')+'. Connect the USB cable / 연결된 기기를 찾지 못했습니다.');
}
