import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const project=path.resolve(process.argv[2]??path.join(path.dirname(fileURLToPath(import.meta.url)),'..'));
const out=path.resolve(process.argv[3]??'nightport-npm-candidate');
await fs.mkdir(out); // Never replace an existing candidate.
const stage=path.join(out,'package');
await fs.mkdir(path.join(stage,'report-server'),{recursive:true});
await fs.mkdir(path.join(stage,'scripts'));
await fs.mkdir(path.join(stage,'bin'));
function replace(s,a,b){if(s.split(a).length!==2)throw Error('Source changed; cannot package: '+a);return s.replace(a,b);}
for(const name of await fs.readdir(path.join(project,'report-server'))){
 if(!name.endsWith('.mjs')||name.endsWith('.test.mjs')||/^(demo-|make-|check-|summarize-)/.test(name))continue;
 let s=await fs.readFile(path.join(project,'report-server',name),'utf8');
 if(name==='project-cli.mjs')s=s.replace('NightPort project CLI (local checkout; not published to npm)','NightPort CLI installation candidate 0.6.1-rc.2').replace('See PROJECT-CLI.md for schema, layout and limitations.','See the package README for scope and installation requirements.');
 if(['diagnostics.mjs','performance.mjs','terminal-history.mjs'].includes(name))s=s.replaceAll("fileURLToPath(new URL('./reports/verified',import.meta.url))","(process.env.NIGHTPORT_REPORTS_DIR ?? fileURLToPath(new URL('./reports/verified',import.meta.url)))");
 if(name==='serve-verified.mjs')s=replace(s,"reportsDir: path.resolve('reports/verified')","reportsDir: path.resolve(process.env.NIGHTPORT_REPORTS_DIR ?? 'reports/verified')");
 if(name==='terminal-ui.mjs'){
  s=replace(s,'export async function launchUi(args=[]){',"export async function launchUi(args=[]){\n if(process.platform==='win32')throw Error('Run the npm launcher inside Linux/WSL. APK builds use the source checkout.');");
  s=replace(s,"}else if(process.env.WSL_DISTRO_NAME){","}else if(process.env.WSL_DISTRO_NAME && !process.env.NIGHTPORT_PACKAGED){");
  const marker="own=await pick('1 / 4  Test source',";
  const start=s.indexOf(marker),end=s.indexOf(';delete options.manifest',start);
  if(start<0||end<start)throw Error('Test-source menu changed');
  s=s.slice(0,start)+"own=1+await pick('1 / 4  Test source',[['Existing bundle','Use your bundle/manifest.json'],['My compiled contract','Check it, write tests and pack it here']])"+s.slice(end);
 }
 await fs.writeFile(path.join(stage,'report-server',name),s.replaceAll('\r\n','\n'));
}
let runner=await fs.readFile(path.join(project,'scripts/dev-session.mjs'),'utf8');
runner=replace(runner,"  const opt=options(process.argv.slice(2));","  const opt=options(process.argv.slice(2));\n  if(!opt.manifest)throw Error('The npm candidate requires --manifest. Build fixtures using the source checkout.');");
runner=replace(runner,"{cwd:report,env,stdio,detached:true}","{cwd:process.env.NIGHTPORT_DATA_DIR??report,env,stdio,detached:true}");
runner=replace(runner,"launch('node',['serve-verified.mjs',manifest,'8787'],'inherit')","launch(process.execPath,[path.join(report,'serve-verified.mjs'),manifest,'8787'],'inherit')");
await fs.writeFile(path.join(stage,'scripts/dev-session.mjs'),runner.replaceAll('\r\n','\n'));
const original=JSON.parse(await fs.readFile(path.join(project,'report-server/package.json'),'utf8'));
await fs.writeFile(path.join(stage,'package.json'),JSON.stringify({name:'nightport-verified-session',version:'0.6.1-rc.2',private:true,type:'module',description:'Local NightPort CLI installation candidate',engines:{node:'>=22'},bin:{nightport:'bin/nightport.mjs'},files:['bin/','report-server/','scripts/','LICENSE','UPSTREAM-LICENSE','README.md'],dependencies:original.dependencies},null,2));
await fs.writeFile(path.join(stage,'bin/nightport.mjs'),`#!/usr/bin/env node
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
process.env.NIGHTPORT_PACKAGED='1';
process.env.NIGHTPORT_DATA_DIR=path.resolve(process.env.NIGHTPORT_DATA_DIR??path.join(os.homedir(),'.local/state/nightport'));
process.env.NIGHTPORT_REPORTS_DIR=path.join(process.env.NIGHTPORT_DATA_DIR,'reports/verified');
try {
 if(process.argv.includes('--version'))console.log('0.6.1-rc.2');
 else {await fs.mkdir(process.env.NIGHTPORT_REPORTS_DIR,{recursive:true});const {main}=await import('../report-server/project-cli.mjs');await main(process.argv.slice(2));}
}catch(e){console.error(e.message);process.exitCode=1;}
`,{mode:0o755});
for(const file of ['LICENSE','UPSTREAM-LICENSE'])await fs.copyFile(path.join(project,file),path.join(stage,file));
await fs.writeFile(path.join(stage,'README.md'),`# NightPort local npm candidate

Version 0.6.1-rc.2 is a local installation candidate, not a published release.
Node 22+; session execution requires Linux/WSL and a release verifier or the existing development verifier. Install a release verifier with nightport verifier install --manifest /path/verifier-release.json. Installation checks SHA256; trust the manifest source. Use the previously validated APK.

Install the .tgz using npm install --global /absolute/path/to/file.tgz.
Use nightport --version, nightport help, nightport ui, nightport inspect/init/doctor/pack/run, nightport history/compare/diagnose.
The packaged UI supports existing bundles and external compiled contracts. Built-in sample compilation, Windows launch wrapping and APK builds stay in the source checkout.
Reports and QR images live under ~/.local/state/nightport (override NIGHTPORT_DATA_DIR). New package sessions do not appear in old checkout history. To inspect old reports, use history/compare/diagnose --reports <directory>.
USB: connect and authorize the phone, then nightport run --manifest /absolute/bundle/manifest.json --usb. Wireless needs separately configured ngrok.
No automatic installation scripts, publication, uploads or on-chain submission are performed by npm installation.

한국어: 저장소 없이 CLI를 설치하는 후보입니다. 검증기 자동 설치는 아직 포함하지 않습니다. 기존 APK와 PC 검증기를 사용하세요. 내장 샘플·APK 빌드는 원본 저장소에서 수행합니다. 보고서는 사용자 데이터 폴더에 저장합니다.
`);
const npm=process.platform==='win32'?'npm.cmd':'npm';
// Use cmd.exe only for invoking npm.cmd on Windows; no shell file operations.
function run(args){const r=process.platform==='win32'?spawnSync('cmd.exe',['/d','/s','/c',[npm,...args].join(' ')],{cwd:stage,encoding:'utf8'}):spawnSync(npm,args,{cwd:stage,encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||r.error?.message||'npm failed');return r.stdout;}
const packed=JSON.parse(run(['pack','--ignore-scripts','--json']));
const entry=Array.isArray(packed)?packed[0]:Object.values(packed)[0];
if(!entry?.filename)throw Error('npm pack returned no archive');
console.log(path.join(stage,entry.filename));
