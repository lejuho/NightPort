import {languageArgs,language,currentLanguage,t,helpText,clipColumns,textColumns} from './terminal-i18n.mjs';
import {environmentDoctor} from './environment-doctor.mjs';
import {createScreen} from './terminal-screen.mjs';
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
 ['nullifier','One-time consumption','Nullifiers, replay rejection and recovery'],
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

The launcher finds compiled contracts, tests and bundle manifests under your folder.
Choose a candidate, browse folders or type a path. Install and run example uses quickstart.
Built-in sample compilation and APK builds require a source checkout.
For your own contract: compile → inspect → init → edit tests → doctor → pack → run.
USB needs an authorized Android device and ADB; no ngrok account is required.
Wireless starts ngrok and requires existing ngrok authentication.
Install NightPort on the phone once. Rebuild only when Android code changes.
Proof verification is local; no transactions are submitted on-chain.
`;
export const COMMAND_HELP={
 inspect:'nightport inspect --managed <compiled-directory>\nInspect the supported compiler metadata and artifact files. No execution.',
 init:'nightport init --managed <compiled-directory> --tests <new-tests.json> [--name demo] [--circuit name] [--witness-module <new-witnesses.mjs>]\nCreate a test draft and optionally a witness adapter. Replace TODO values and implement generated bodies before packing. Existing files are never overwritten.',
 pack:'nightport pack --managed <compiled-directory> --tests <tests.json> --out <new-bundle-directory>\nPackage artifacts and test settings. This does not generate or verify proofs.',
 run:'nightport run --manifest <bundle/manifest.json> [--usb | --origin https://host]\nnightport run --managed <compiled-directory> --tests <tests.json> --out <new-bundle-directory> [--usb | --origin https://host]\nRun in Linux/WSL. Default: ngrok. For guided USB setup use nightport ui.\nUSB automatically discovers ADB, selects one authorized device and confirms port forwarding. Use --serial for multiple devices.',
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
const FIRST_HINT=' ↑/↓ select · Enter continue · Esc cancel',BACK_HINT=' ↑/↓ select · Enter continue · Esc back · q cancel';
const width=()=>Math.max(1,(process.stdout.columns??80)-2);
// Rows a block of text occupies after terminal wrapping; used to erase exactly what was printed.
export function rowsOf(text,columns=process.stdout.columns??80){return text.split('\n').reduce((sum,l)=>sum+Math.max(1,Math.ceil(textColumns(l)/Math.max(1,columns))),0);}
export function adbDevices(stdout){return String(stdout??'').split(/\r?\n/).map(l=>l.trim()).filter(l=>/^\S+\s+device$/.test(l)).map(l=>l.split(/\s+/)[0]);}
function listDevices(exe){const r=spawnSync(exe,['devices'],{encoding:'utf8',timeout:15000,windowsHide:true});return r.error||r.status!==0?null:adbDevices(r.stdout);}
// Passed checks are one short line; anything else keeps its corrective guidance. "!" lines render as problems.
export function environmentLines(checks,lang='en',plain=false){
 const mark={PASS:'✓',FAIL:'!',WARN:'▲'};
 return checks.map(c=>plain?`${c.status} ${c.id}${c.status==='PASS'?'':': '+c[lang]}`:c.status==='PASS'?'✓ '+c.id:`${mark[c.status]??'–'} ${c.id}: ${c[lang]}`);
}
// The session runs this same check at startup, so it has to run in the shell that will run the session.
function checkEnvironment(o,{root,distro}){
 if(process.platform!=='win32')return environmentDoctor(o);
 const linuxRoot=outputOf('wsl.exe',['-d',distro,'--exec','wslpath','-a',root.replaceAll('\\','/')]);
 const r=spawnSync('wsl.exe',['-d',distro,'--cd',linuxRoot,'--exec','bash','-ic',`node report-server/project-cli.mjs doctor --environment --transport ${o.transport}${o.compile?' --compile':''} --json`],{encoding:'utf8',timeout:60000,windowsHide:true});
 const out=r.stdout??'',from=out.indexOf('{'),to=out.lastIndexOf('}');
 if(from<0||to<from)throw Error('! The environment check could not run in the selected WSL distribution.');
 return JSON.parse(out.slice(from,to+1));
}
// Runs steps in order. A step throwing BACK returns to the previous step that ran; BACK on the first one cancels.
export async function walk(steps,erase=()=>{}){
 const done=[];const next=from=>{let i=from;while(i<steps.length&&steps[i].when&&!steps[i].when())i++;return i;};
 for(let i=next(0);i<steps.length;){
  try{const rows=await steps[i].run(done.length===0);done.push({i,rows:rows??0});i=next(i+1);}
  catch(e){if(e.message!=='BACK')throw e;const prev=done.pop();if(!prev)throw Error('CANCELLED');erase(prev.rows);i=prev.i;}
 }
}
async function choose(title,items,plain,first=false){
 title=t(title);items=items.map(([label,detail])=>[t(label),t(detail)]);
 if(plain){
   const rl=createInterface({input:process.stdin,output:process.stdout});
   try{console.log('\n'+title);items.forEach(([label,detail],i)=>console.log(`  ${i+1}. ${label}${detail?' — '+detail:''}`));
     for(;;){const a=(await rl.question(t(first?'Choose a number (q to cancel): ':'Choose a number (b to go back, q to cancel): '))).trim();if(a==='q')throw Error('CANCELLED');if(a==='b'&&!first)throw Error('BACK');const n=Number(a);if(Number.isInteger(n)&&n>=1&&n<=items.length)return n-1;console.log(t('Select one of the numbers above.'));}
   }finally{rl.close();process.stdin.pause();}
 }
 readline.emitKeypressEvents(process.stdin);const wasRaw=process.stdin.isRaw;process.stdin.setRawMode(true);process.stdin.resume();
 let selected=0,drawn=false;
 const line=s=>clipColumns(s,width())+'\n';
 const clear=()=>{if(drawn)process.stdout.write(`\x1b[${items.length+2}A\x1b[J`);};
 const draw=()=>{clear();process.stdout.write(line(title));items.forEach(([label,detail],i)=>process.stdout.write(line(` ${i===selected?'›':' '} ${label}${i===selected&&detail?'  '+detail:''}`)));process.stdout.write(line(t(first?FIRST_HINT:BACK_HINT)));drawn=true;};
 draw();
 return new Promise((resolve,reject)=>{
   // The menu removes itself; the caller prints a one-line summary of the answer in its place.
   const done=(error)=>{process.stdin.off('keypress',key);process.stdin.setRawMode(wasRaw??false);process.stdin.pause();clear();error?reject(error):resolve(selected);};
   const key=(str,k={})=>{if(str==='q'||k.ctrl&&k.name==='c')return done(Error('CANCELLED'));if(k.name==='escape'||k.name==='left')return done(Error(first?'CANCELLED':'BACK'));if(k.name==='up')selected=(selected+items.length-1)%items.length;else if(k.name==='down')selected=(selected+1)%items.length;else if(k.name==='return')return done();else return;draw();};
   process.stdin.on('keypress',key);
 });
}
// An empty answer goes back one step. In cursor mode the prompt line is removed once answered.
async function input(label,plain){
 const prompt=`${t(label)} ${t('(leave empty to go back)')}: `;
 const rl=createInterface({input:process.stdin,output:process.stdout});let answer;
 try{answer=(await rl.question(prompt)).trim();}finally{rl.close();process.stdin.pause();}
 if(!plain)process.stdout.write(`\x1b[${rowsOf(prompt+answer)}A\x1b[J`);
 if(!answer)throw Error('BACK');
 return answer;
}
export async function launchUi(args=[]){
 const parsed=languageArgs(args);args=parsed.args;language(parsed.language??'en');
 if(args.some(a=>['--help','-h'].includes(a))){console.log(helpText('ui',UI_HELP));return;}
 if(args.some(a=>a!=='--plain'))throw Error('Use nightport ui [--plain]');
 if(!process.stdin.isTTY||!process.stdout.isTTY)throw Error('The guided launcher needs an interactive terminal. Use nightport help for scriptable commands.');
 const plain=args.includes('--plain')||process.env.TERM==='dumb'||!!process.env.NO_COLOR||(process.stdout.rows??24)<18;
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
 // Everything a step prints goes through say() so going back can erase exactly those rows.
 // Full-screen layout when the terminal has room for it; otherwise the line-by-line menus below.
 const screen=!plain&&(process.stdout.columns??80)>=80&&(process.stdout.rows??24)>=22?createScreen():null;
 const say=text=>{process.stdout.write(text+'\n');return rowsOf(text);};
 const erase=rows=>{if(screen)screen.erase(rows);else if(!plain&&rows>0)process.stdout.write(`\x1b[${rows}A\x1b[J`);};
 const kept=(label,value)=>screen?screen.kept(label,value):say(clipColumns(`  ${plain?'-':'✓'} ${t(label)}  ${value}`,width()));
 const pick=(title,items,first=false,body=[])=>screen?screen.choose(title,items,first,body):choose(title,items,plain,first);
 const ask=label=>screen?screen.input(label):input(label,plain);
 const banner=()=>screen?0:say('\n'+(plain?'NIGHTPORT':'  ▟▙  NIGHTPORT')+'\n  '+t('Mobile circuit test runner')+'\n\n  '+t('Configure > Scan QR > Prove on phone > Verify on PC')+'\n');
 let windowsProject=null,distro=process.env.WSL_DISTRO_NAME,distros=[];
 if(process.platform==='win32'){
   windowsProject=root;
   const list=spawnSync('wsl.exe',['-l','-q'],{encoding:'utf16le',timeout:10000,windowsHide:true});
   distros=(list.stdout??'').replaceAll('\0','').split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('docker-'));
   if(list.error||list.status!==0||!distros.length)throw Error('No WSL distribution found. Use a Linux shell with Node, Compact and the native verifier installed.');
   distros.sort((a,b)=>(a==='Ubuntu-24.04'?-1:b==='Ubuntu-24.04'?1:0));
 }else if(process.env.WSL_DISTRO_NAME){
   const win=outputOf('wslpath',['-w',root]);
   // Existing Windows build wrapper supports checkouts on a Windows drive.
   if(/^[A-Za-z]:\\/.test(win))windowsProject=win;
 }
 if(parsed.language)banner();
 const options={rebuild:false};let own=0,command=null,project=null,quickstartArgs=null;
 const adb=windowsProject?'adb.exe':'adb';
 // Lines above a question. Outside the full-screen layout they are printed, then removed once answered.
 const report=async(title,lines,items)=>{
   if(screen)return screen.choose(title,items,false,lines);
   const rows=say('\n'+lines.map(l=>'  '+t(l)).join('\n')+'\n');
   try{return await choose(title,items,plain);}finally{erase(rows);}
 };
 // A message for work that blocks; the returned function removes it again.
 const busy=(title,line)=>{if(screen){screen.show(title,[line]);return()=>{};}const rows=say('  '+t(line));return()=>erase(rows);};
 // Paths under the current folder read better relative to it.
 const near=p=>{const r=path.relative(process.cwd(),p);return r&&!r.startsWith('..')&&!path.isAbsolute(r)?r:p;};
 const checking=async o=>{
   const done=busy('Environment check','Checking the environment…');
   try{return await checkEnvironment(o,{root,distro});}
   catch(e){if(!e.message.startsWith('!'))throw e;return {status:'BLOCKED',checks:[],error:e.message};}
   finally{done();}
 };
 const checkLines=r=>r.error?[r.error]:environmentLines(r.checks,currentLanguage(),plain);
 const transports=[['usb','USB cable','No account required · enable USB debugging'],['ngrok','Wireless / ngrok','Existing ngrok account and authentication required'],['origin','Existing HTTPS tunnel','Bring your own tunnel to port 8787']];
 try{await walk([
  {when:()=>!parsed.language,run:async first=>{
    const selected=await pick('Language / 언어',[['English',''],['한국어','']],first);language(selected===1?'ko':'en');
    return kept('Language / 언어',selected===1?'한국어':'English')+banner();}},
  {when:()=>process.platform==='win32',run:async first=>{
    distro=distros[await pick('WSL environment',distros.map(d=>[d,d==='Ubuntu-24.04'?'Recommended for this checkout':'']),first)];
    return kept('Environment',distro);}},
  {run:async first=>{
    for(;;){
      const action=await pick('What would you like to do?',[['Run a test','Pick a test and a connection'],['Check environment','Node, verifier, Compact, ADB and ngrok'],['View history','Past runs, diagnostics and comparison'],...(process.platform==='win32'?[]:[['Install and run example','Prepare verifier and BBoard, then show the USB QR']])],first);
      if(action===0)return 0;
      if(action===2){const {browseHistory}=await import('./terminal-history.mjs');await browseHistory({report,busy,plain});continue;}
      if(action===3){
        let apk;try{apk=await pick('Android app',[['Use installed APK','The signed release APK is already on the phone'],['Install release APK','USB update only; never uninstall the existing app']]);}catch(e){if(e.message==='BACK')continue;throw e;}
        quickstartArgs=['quickstart','--usb',...(apk===1?['--install-apk']:[]),'--lang',currentLanguage()];throw Error('QUICKSTART');
      }
      // Not tied to one connection yet, so show what both USB and wireless need.
      for(;;){
        const usb=await checking({transport:'usb',compile:!process.env.NIGHTPORT_PACKAGED}),wireless=usb.error?usb:await checking({transport:'ngrok',compile:!process.env.NIGHTPORT_PACKAGED});
        const lines=[...checkLines({...usb,checks:[...usb.checks,...wireless.checks.filter(c=>c.id==='ngrok')]}),'','ADB is only needed for USB, ngrok only for wireless.','Device authorization, ngrok login and proofs are checked when a session starts.'];
        let again;try{again=await report('Environment check',lines,[['Check again',''],['Back','']])===0;}catch(e){if(e.message!=='BACK')throw e;again=false;}
        if(!again)break;
      }
    }}},
  // Packing runs here in the launcher's own process, so the contract option needs the Linux/WSL shell.
  {run:async()=>{own=await pick('1 / 4  Test source',[['Built-in sample','Start with a known test suite'],['Existing bundle','Use your bundle/manifest.json'],...(process.platform==='win32'?[]:[['My compiled contract','Check it, write tests and pack it here']])]);delete options.manifest;delete options.fixture;project=null;}},
  {when:()=>own===2,run:async()=>{
    const [{prepareContract},cli,{doctor}]=await Promise.all([import('./terminal-project.mjs'),import('./project-cli.mjs'),import('./doctor.mjs')]);
    project=await prepareContract({ask,report,busy,plain},{inspectManaged:cli.inspectManaged,initTests:cli.initTests,packProject:cli.packProject,doctor});
    // The bundle is written only once Start is chosen; its manifest path is already known.
    options.manifest=path.join(project.out,'manifest.json');
    return kept('Test',t('My compiled contract')+' · '+path.basename(project.managed));}},
  {when:()=>!own,run:async()=>{
    const [id,name]=FIXTURES[await pick('Choose a sample',FIXTURES.map(([,name,detail])=>[name,detail]))];options.fixture=id;
    return kept('Test',t('Built-in sample')+' · '+t(name));}},
  {when:()=>own===1,run:async()=>{
    const {pickPath}=await import('./terminal-files.mjs');
    let local;
    for(;;){
      const chosen=await pickPath({ask,report,busy,plain},{title:'1 / 4  Test source',kind:'manifest'});
      // A wrong file is reported here and another can be chosen, instead of ending the launcher.
      try{local=await fs.realpath(chosen);const m=JSON.parse(await fs.readFile(local,'utf8'));if(m.schema!==2||!Array.isArray(m.cases))throw Error('Expected a NightPort schema 2 bundle manifest');break;}
      catch(e){const problem=e.code==='ENOENT'?'File not found':e instanceof SyntaxError?'This file is not valid JSON':e.message;await report('1 / 4  Test source',['! '+t(problem),'',chosen],[['Choose another file','']]);}
    }
    options.manifest=process.platform==='win32'?outputOf('wsl.exe',['-d',distro,'--exec','wslpath','-a',local.replaceAll('\\','/')]):local;
    return kept('Test',t('Existing bundle')+' · '+local);}},
  {run:async()=>{
    for(;;){
      const [id,label]=transports[await pick('2 / 4  Phone connection',transports.map(([,label,detail])=>[label,detail]))];
      options.transport=id;delete options.origin;
      if(id==='origin')return 0;
      if(id!=='usb')return kept('Connection',t(label));
              return kept('Connection',t(label));
}}},
  {when:()=>options.transport==='origin',run:async()=>{
    options.origin=originValue(await ask('HTTPS origin'));
    return kept('Connection',t('Existing HTTPS tunnel')+' · '+options.origin);}},
  {when:()=>!!windowsProject,run:async()=>{
    options.rebuild=(await pick('3 / 4  Android app',[['Use installed APK','Choose this when only tests/contracts changed'],['Rebuild and install APK','USB debugging connection required']]))===1;
    return kept('APK',t(options.rebuild?'rebuild + install':'use installed app'));}},
  {run:async()=>{
    command=plan(options,{root,windowsProject,distro});
    if(!project)await fs.access(options.manifest?(process.platform==='win32'?outputOf('wsl.exe',['-d',distro,'--exec','wslpath','-w',options.manifest]):options.manifest):path.join(root,'report-server',`build-${options.fixture}.sh`));
    const note=windowsProject?[]:[t('3 / 4  Android app: use the installed NightPort APK.')];
    const review='  '+t('Test')+': '+(project?near(project.tests)+'\n  '+t('New bundle')+': '+near(project.out):options.manifest??options.fixture)+'\n  '+t('Connection')+': '+options.transport+'\n  APK: '+t(options.rebuild?'rebuild + install':'use installed app')+'\n  '+t('Environment')+': '+(distro??'Linux')+'\n\n'+t('Command')+'\n'+command.preview;
    const starts=[['Start','Prepare the session and show its QR'],['Cancel','No build or session will be started']];
    // The session refuses to start on a failed check; find that out here, where the choices can still be changed.
    let ready;
    for(;;){
      ready=await checking({transport:options.transport,compile:!options.manifest});
      if(ready.status!=='BLOCKED')break;
      if(await report('4 / 4  Review',['! The session cannot start until these are fixed.','',...checkLines(ready).filter(l=>plain?!l.startsWith('PASS'):!l.startsWith('✓'))],[['Check again',''],['Cancel','No build or session will be started']])===1)throw Error('CANCELLED');
    }
    const passed=[plain?t('✓ Environment check passed').slice(2):t('✓ Environment check passed'),...checkLines(ready).filter(l=>plain?l.startsWith('WARN'):l.startsWith('▲'))];
    let start;
    if(screen)start=await screen.choose('4 / 4  Review',starts,false,[...note,review,'',...passed,'',t('Start session?')]);
    else{
      const rows=note.reduce((sum,line)=>sum+say('\n'+line),0)+say('\n'+t('4 / 4  Review')+'\n'+review+'\n\n'+passed.map(l=>'  '+l).join('\n')+'\n');
      try{start=await choose('Start session?',starts,plain);}catch(e){if(e.message==='BACK')erase(rows);throw e;}
    }
    if(start===1)throw Error('CANCELLED');
    if(project){
      const done=busy('4 / 4  Review','Packing the bundle…');
      try{const {packProject}=await import('./project-cli.mjs');await packProject(project);}
      catch(e){done();try{await report('4 / 4  Review',['! '+t(e.message)],[['Back','']]);}catch(back){if(back.message!=='BACK')throw back;}throw Error('BACK');}
      done();
    }}}
 ],erase);}catch(e){if(e.message!=='QUICKSTART')throw e;}finally{screen?.close();}
 if(quickstartArgs){const {main}=await import('./project-cli.mjs');await main(quickstartArgs);return;}
 // The alternate screen is gone now; leave the answers in the normal scrollback.
 if(screen)for(const [label,value] of screen.summary())console.log(clipColumns(`  ✓ ${label}  ${value}`,width()));
 console.log(t('Environment checks run in the selected Linux/WSL shell before the tunnel and QR server start.'));
 console.log('\n'+t('Scan the session QR in NightPort. Keep this terminal open.')+'\n'+t('Results appear here automatically. After checking the phone, press Ctrl+C.')+'\n');
 process.exitCode=await run(command.exe,command.args,{cwd:root});
}
