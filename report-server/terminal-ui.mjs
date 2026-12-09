import {languageArgs,language,t,helpText,clipColumns} from './terminal-i18n.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn,spawnSync} from 'node:child_process';
import readline from 'node:readline';
import {createInterface} from 'node:readline/promises';

export const FIXTURES=[
 ['hello','Hello World','Strings, Unicode and independent proof verification'],
 ['multicircuit','Multiple circuits','Run increment and add from one bundle'],
 ['scenario','Public state','Carry state between calls'],
 ['private-counter','Private state','Carry witness state between calls'],
 ['map-lifecycle','Map lifecycle','Insert, read, update and delete'],
 ['merkle','Merkle tree','Insert leaves and check roots'],
 ['membership','Membership','Valid proofs and invalid leaf/path/root rejection'],
 ['rollback','Rollback and retry','Restore public/private state after rejection'],
 ['map','Map basics','Insert and read two entries']
];
export const UI_HELP=`NightPort — mobile circuit tests

  nightport                       Open the guided launcher (interactive terminal)
  nightport ui                     Choose a test, connection and APK action
  nightport ui --plain             Use numbered menus without cursor controls
  nightport ui --lang ko           Start in Korean (--lang en for English)
  nightport help --lang ko         Korean help
  nightport help                   Show all commands
  nightport help run               Show command-specific help

The launcher runs built-in samples or an existing bundle/manifest.json.
For your own compiled contract: inspect → init → edit tests → pack → run.
USB needs an authorized Android device and ADB; no ngrok account is required.
Wireless starts ngrok and requires existing ngrok authentication.
Install NightPort on the phone once. Rebuild only when Android code changes.
Proof verification is local; no transactions are submitted on-chain.
`;
export const COMMAND_HELP={
 inspect:'nightport inspect --managed <compiled-directory>\nInspect the supported compiler metadata and artifact files. No execution.',
 init:'nightport init --managed <compiled-directory> --tests <new-tests.json> [--name demo] [--circuit name]\nCreate a test draft. Replace TODO values before packing. Existing files are never overwritten.',
 pack:'nightport pack --managed <compiled-directory> --tests <tests.json> --out <new-bundle-directory>\nPackage artifacts and test settings. This does not generate or verify proofs.',
 run:'nightport run --manifest <bundle/manifest.json> [--usb | --origin https://host]\nnightport run --managed <compiled-directory> --tests <tests.json> --out <new-bundle-directory> [--usb | --origin https://host]\nRun in Linux/WSL. Default: ngrok. For guided USB setup use nightport ui.\nDirect --usb runs the local server; configure adb reverse tcp:8787 tcp:8787 separately.',
 ui:UI_HELP
};
export function originValue(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Enter an HTTPS origin only, for example https://example.ngrok-free.dev');return u.origin;}
const quote=s=>"'"+String(s).replaceAll("'","'\\''")+"'";
export function plan(options,environment){
 const {root,windowsProject,distro}=environment;
 if(!['usb','ngrok','origin'].includes(options.transport))throw Error('Unknown connection');
 if(!options.manifest&&!FIXTURES.some(([id])=>id===options.fixture))throw Error('Unknown sample');
 if(options.manifest&&options.fixture)throw Error('Choose one test source');
 if(options.rebuild&&!windowsProject)throw Error('APK rebuild is available through the Windows launcher. Build/install the APK separately on this host.');
 const flags=options.manifest?['--manifest',options.manifest]:['--fixture',options.fixture];
 if(options.transport==='usb')flags.push('--usb');
 if(options.transport==='origin')flags.push('--origin',originValue(options.origin));
 if(windowsProject){
   if(!distro)throw Error('Choose a WSL distribution');
   const ps=['-NoProfile','-ExecutionPolicy','Bypass','-File',windowsProject.replace(/[\\/]$/,'')+'\\scripts\\dev.ps1','-Distro',distro];
   if(options.manifest)ps.push('-Manifest',options.manifest);else ps.push('-Fixture',options.fixture);
   if(options.transport==='usb')ps.push('-Usb');
   if(options.transport==='origin')ps.push('-Origin',originValue(options.origin));
   if(options.rebuild)ps.push('-RebuildApk');
   return {exe:'powershell.exe',args:ps,preview:'powershell.exe '+ps.map(quote).join(' '),usbSetup:false};
 }
 return {exe:process.execPath,args:[path.join(root,'scripts/dev-session.mjs'),...flags],preview:'node '+[path.join(root,'scripts/dev-session.mjs'),...flags].map(quote).join(' '),usbSetup:options.transport==='usb'};
}
function run(exe,args,opts={}){return new Promise((resolve,reject)=>{const child=spawn(exe,args,{stdio:'inherit',shell:false,...opts});child.once('error',reject);child.once('exit',(code,signal)=>resolve(signal?130:code??1));});}
function outputOf(exe,args){const r=spawnSync(exe,args,{encoding:'utf8',timeout:15000,windowsHide:true});if(r.error||r.status!==0)throw Error(`${exe} failed: ${r.error?.message??r.stderr?.trim()??r.status}`);return r.stdout.trim();}
async function choose(title,items,plain){
 title=t(title);items=items.map(([label,detail])=>[t(label),t(detail)]);
 if(plain){
   const rl=createInterface({input:process.stdin,output:process.stdout});
   try{console.log('\n'+title);items.forEach(([label,detail],i)=>console.log(`  ${i+1}. ${label}${detail?' — '+detail:''}`));
     for(;;){const a=(await rl.question(t('Choose a number (q to cancel): '))).trim();if(a==='q')throw Error('CANCELLED');const n=Number(a);if(Number.isInteger(n)&&n>=1&&n<=items.length)return n-1;console.log(t('Select one of the numbers above.'));}
   }finally{rl.close();process.stdin.pause();}
 }
 readline.emitKeypressEvents(process.stdin);const wasRaw=process.stdin.isRaw;process.stdin.setRawMode(true);process.stdin.resume();
 let selected=0,drawn=false;
 const line=s=>clipColumns(s,Math.max(1,(process.stdout.columns??80)-2))+'\n';
 const draw=()=>{if(drawn)process.stdout.write(`\x1b[${items.length+2}A\x1b[J`);process.stdout.write(line(title));items.forEach(([label,detail],i)=>process.stdout.write(line(` ${i===selected?'›':' '} ${label}${i===selected&&detail?'  '+detail:''}`)));process.stdout.write(line(t(' ↑/↓ select · Enter continue · Esc cancel')));drawn=true;};
 draw();
 return new Promise((resolve,reject)=>{
   const done=(error)=>{process.stdin.off('keypress',key);process.stdin.setRawMode(wasRaw??false);process.stdin.pause();error?reject(error):resolve(selected);};
   const key=(str,k={})=>{if(k.name==='escape'||str==='q'||k.ctrl&&k.name==='c')return done(Error('CANCELLED'));if(k.name==='up')selected=(selected+items.length-1)%items.length;else if(k.name==='down')selected=(selected+1)%items.length;else if(k.name==='return')return done();else return;draw();};
   process.stdin.on('keypress',key);
 });
}
async function input(label,initial=''){
 label=t(label);
 const rl=createInterface({input:process.stdin,output:process.stdout});try{return (await rl.question(`${label}${initial?' ['+initial+']':''}: `)).trim()||initial;}finally{rl.close();process.stdin.pause();}
}
export async function launchUi(args=[]){
 const parsed=languageArgs(args);args=parsed.args;language(parsed.language??'en');
 if(args.some(a=>['--help','-h'].includes(a))){console.log(helpText('ui',UI_HELP));return;}
 if(args.some(a=>a!=='--plain'))throw Error('Use nightport ui [--plain]');
 if(!process.stdin.isTTY||!process.stdout.isTTY)throw Error('The guided launcher needs an interactive terminal. Use nightport help for scriptable commands.');
 const plain=args.includes('--plain')||process.env.TERM==='dumb'||!!process.env.NO_COLOR||(process.stdout.rows??24)<18;
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
 if(!parsed.language){const selected=await choose('Language / 언어',[['English',''],['한국어','']],plain);language(selected===1?'ko':'en');}
 console.log('\n'+(plain?'NIGHTPORT':'  ▟▙  NIGHTPORT')+'\n  '+t('Mobile circuit test runner')+'\n\n  '+t('Configure > Scan QR > Prove on phone > Verify on PC')+'\n');
 let windowsProject=null,distro=process.env.WSL_DISTRO_NAME;
 if(process.platform==='win32'){
   windowsProject=root;
   const list=spawnSync('wsl.exe',['-l','-q'],{encoding:'utf16le',timeout:10000,windowsHide:true});
   const distros=(list.stdout??'').replaceAll('\0','').split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('docker-'));
   if(list.error||list.status!==0||!distros.length)throw Error('No WSL distribution found. Use a Linux shell with Node, Compact and the native verifier installed.');
   distros.sort((a,b)=>(a==='Ubuntu-24.04'?-1:b==='Ubuntu-24.04'?1:0));
   distro=distros[await choose('WSL environment',distros.map(d=>[d,d==='Ubuntu-24.04'?'Recommended for this checkout':'']),plain)];
 }else if(process.env.WSL_DISTRO_NAME){
   const win=outputOf('wslpath',['-w',root]);
   // Existing Windows build wrapper supports checkouts on a Windows drive.
   if(/^[A-Za-z]:\\/.test(win))windowsProject=win;
 }
 const own=await choose('1 / 4  Test source',[['Built-in sample','Start with a known test suite'],['Existing bundle','Use your bundle/manifest.json']],plain);
 const options={};
 if(own){
   const entered=await input('Manifest path');if(!entered)throw Error('A manifest path is required');
   const local=await fs.realpath(path.resolve(entered));const m=JSON.parse(await fs.readFile(local,'utf8'));
   if(m.schema!==2||!Array.isArray(m.cases))throw Error('Expected a NightPort schema 2 bundle manifest');
   options.manifest=process.platform==='win32'?outputOf('wsl.exe',['-d',distro,'--exec','wslpath','-a',local.replaceAll('\\','/')]):local;
 }else options.fixture=FIXTURES[await choose('Choose a sample',FIXTURES.map(([,name,detail])=>[name,detail]),plain)][0];
 const transports=['usb','ngrok','origin'];
 options.transport=transports[await choose('2 / 4  Phone connection',[
   ['USB cable','No account required · enable USB debugging'],
   ['Wireless / ngrok','Existing ngrok account and authentication required'],
   ['Existing HTTPS tunnel','Bring your own tunnel to port 8787']
 ],plain)];
 if(options.transport==='origin')options.origin=originValue(await input('HTTPS origin'));
 options.rebuild=false;
 if(windowsProject)options.rebuild=(await choose('3 / 4  Android app',[
   ['Use installed APK','Choose this when only tests/contracts changed'],
   ['Rebuild and install APK','USB debugging connection required']
 ],plain))===1;
 else console.log('\n'+t('3 / 4  Android app: use the installed NightPort APK.'));
 const command=plan(options,{root,windowsProject,distro});
 await fs.access(options.manifest?(process.platform==='win32'?outputOf('wsl.exe',['-d',distro,'--exec','wslpath','-w',options.manifest]):options.manifest):path.join(root,'report-server',`build-${options.fixture}.sh`));
 console.log('\n'+t('4 / 4  Review')+'\n  '+t('Test')+': '+(options.manifest??options.fixture)+'\n  '+t('Connection')+': '+options.transport+'\n  APK: '+t(options.rebuild?'rebuild + install':'use installed app')+'\n  '+t('Environment')+': '+(distro??'Linux')+'\n\n'+t('Command')+'\n'+command.preview+'\n');
 if(await choose('Start session?',[['Start','Prepare the session and show its QR'],['Cancel','No build or session will be started']],plain))return;
 if(command.usbSetup){
   const devices=outputOf('adb',['devices']).split(/\r?\n/).filter(l=>/^\S+\s+device$/.test(l)).map(l=>l.split(/\s+/)[0]);
   if(devices.length!==1)throw Error('Connect exactly one authorized Android device. Check adb devices.');
   const code=await run('adb',['-s',devices[0],'reverse','tcp:8787','tcp:8787']);if(code!==0)throw Error('ADB reverse failed');
 }
 console.log('\n'+t('Scan the session QR in NightPort. Keep this terminal open.')+'\n'+t('Ctrl+C stops the session. Proof results appear on the phone and in reports/verified.')+'\n');
 process.exitCode=await run(command.exe,command.args,{cwd:root});
}
