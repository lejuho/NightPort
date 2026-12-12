#!/usr/bin/env node
import {CLI_VERSION} from './version.mjs';
import {witnessScaffold,writeNewDrafts} from './witness-scaffold.mjs';
import {constructorArity} from './initialization.mjs';
import {splitCircuits} from './proof-circuits.mjs';
import {languageArgs,language,t,helpText} from './terminal-i18n.mjs';
import {compilerInfo,witnessSupport,typeShape,validateCompilerWitnesses,validateCompilerArguments} from './compiler-types.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {prepareBundle} from './prepare-bundle.mjs';

const safeName=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(s)&&!['__proto__','prototype','constructor','__nightport_capture'].includes(s);
const json=async p=>JSON.parse((await fs.readFile(p,'utf8')).replace(/^\uFEFF/,''));
export function parseArgs(args) {
  const command=args.shift()??'help';
  if(['--help','-h','help'].includes(command))return {command:'help'};
  const allowed={doctor:['managed','tests','json'],inspect:['managed'],init:['managed','tests','name','circuit','witness-module'],pack:['managed','tests','out'],run:['managed','tests','out','manifest','usb','origin','serial']}[command];
  if(!allowed)throw Error('Unknown command: '+command);
  const out={command};
  for(let i=0;i<args.length;i++){
    const key=args[i].replace(/^--/,'');
    if(!args[i].startsWith('--')||!allowed.includes(key)||Object.hasOwn(out,key))throw Error('Unknown/duplicate option: '+args[i]);
    if(key==='usb'||key==='json')out[key]=true;
    else {if(!args[i+1]||args[i+1].startsWith('--'))throw Error('Missing value: '+args[i]);out[key]=args[++i];}
  }
  const required=command==='doctor'?['managed','tests']:command==='inspect'?['managed']:command==='init'?['managed','tests']:command==='run'&&out.manifest?[]:['managed','tests','out'];
  for(const key of required)if(!out[key])throw Error('Required option: --'+key);
  if(out.manifest&&['managed','tests','out'].some(k=>out[k]))throw Error('--manifest cannot be combined with --managed, --tests or --out');
  if(out.serial&&!out.usb)throw Error('--serial requires --usb');
  if(out.usb&&out.origin)throw Error('--usb and --origin cannot be combined');
  return out;
}
export async function inspectManaged(input) {
  const managed=await fs.realpath(path.resolve(input));
  async function artifact(relative) {
    const p=await fs.realpath(path.join(managed,relative)),rel=path.relative(managed,p);
    if(rel.startsWith('..')||path.isAbsolute(rel))throw Error('Artifact escapes managed directory: '+relative);
    const st=await fs.stat(p);if(!st.isFile()||st.size>128*1024*1024)throw Error('Unsupported artifact: '+relative);
    return {path:relative,bytes:st.size};
  }
  await artifact('compiler/contract-info.json');
  const info=await compilerInfo(path.join(managed,'compiler/contract-info.json'));
  if(info['compiler-version']!=='0.31.0'||info['runtime-version']!=='0.16.0')throw Error('Supported versions: Compact 0.31.0 / runtime 0.16.0. Recompile with the pinned toolchain.');
  const {circuits,pureCircuits}=splitCircuits(info),witnesses=info.witnesses??[];
  if(!Array.isArray(circuits)||circuits.length<1||circuits.length>16||circuits.some(c=>!safeName(c.name)||c.pure!==false||c.proof!==true||!Array.isArray(c.arguments))||new Set(circuits.map(c=>c.name)).size!==circuits.length)throw Error('Supported layout: 1..16 distinct impure proof circuits; pure/unproven circuits are currently unsupported by the packer.');
  if((info.contracts?.length??0)!==0)throw Error('Cross-contract metadata is currently unsupported');
  if(!Array.isArray(witnesses)||witnesses.length>16||new Set(witnesses.map(w=>w.name)).size!==witnesses.length)throw Error('Invalid witness metadata');
  const supportedWitnesses=witnesses.map(witnessSupport);
  const supportedArguments=circuits.map(c=>({circuit:c.name,arguments:c.arguments.map(a=>({name:a.name,valueShape:typeShape(a.type)}))}));
  const files=[await artifact('contract/index.js')];
  for(const c of circuits)for(const p of [`keys/${c.name}.prover`,`keys/${c.name}.verifier`,`zkir/${c.name}.bzkir`])files.push(await artifact(p));
  if(files.reduce((sum,f)=>sum+f.bytes,0)>512*1024*1024)throw Error('Artifacts exceed 512 MiB');
  return {managed,constructorArgCount:constructorArity(await fs.readFile(path.join(managed,'contract/index.js'),'utf8')),compiler:info['compiler-version'],runtime:info['runtime-version'],circuits,pureCircuits,witnesses,supportedWitnesses,supportedArguments,ledger:info.ledger??[],files,scope:'metadata-and-files-only; execution and proof validity not checked'};
}
export async function initTests(opt) {
  const inspection=await inspectManaged(opt.managed);
  const name=opt.name??path.basename(inspection.managed);
  if(!/^[A-Za-z0-9_-]{1,64}$/.test(name))throw Error('Specify --name using 1..64 ASCII letters, digits, underscore or hyphen');
  const selected=opt.circuit?inspection.circuits.filter(c=>c.name===opt.circuit):inspection.circuits;
  if(selected.length===0)throw Error('Unknown --circuit');
  // Deliberately invalid TODO nodes prevent guessed inputs from becoming a test pass.
  const cases=selected.map(c=>({id:c.name+'-normal',circuit:c.name,args:c.arguments.map(a=>({kind:'TODO',compilerArgument:a,valueShape:typeShape(a.type)})),witnesses:Object.fromEntries(inspection.witnesses.map(w=>[w.name,{kind:'TODO',compilerResult:w['result type'],supportedKinds:witnessSupport(w).kinds,valueShape:witnessSupport(w).valueShape}])),expect:{outcome:'prove'}}));
  const config={schema:1,name,cases};
  if(inspection.constructorArgCount>0)config.initialization={constructorArgs:Array.from({length:inspection.constructorArgCount},()=>({kind:'TODO',note:'Review generated initialState parameter types'})),privateState:{kind:'struct',fields:{}}};
  const target=path.resolve(opt.tests);
  const drafts=[];
  if(opt['witness-module']) {
    const modulePath=path.resolve(opt['witness-module']);
    const source=witnessScaffold(inspection.witnesses);
    config.witnessModule=path.relative(path.dirname(target),modulePath).split(path.sep).join('/');
    for(const c of cases)c.witnesses=Object.fromEntries(inspection.witnesses.map(w=>[w.name,{kind:'module',export:w.name}]));
    drafts.push([modulePath,source]);
    if(!config.initialization)config.initialization={constructorArgs:[],privateState:{kind:'struct',fields:{}}};
  }
  await writeNewDrafts([[target,JSON.stringify(config,null,2)+'\n'],...drafts]);
  return {tests:target,...(opt['witness-module']?{witnessModule:path.resolve(opt['witness-module'])}:{}),cases:cases.length,needsEditing:inspection.constructorArgCount>0||cases.some(c=>c.args.length||Object.keys(c.witnesses).length),note:'Review inputs and expected outcomes. Each case starts from fresh state unless a sequential scenario is configured.'};
}
export async function packProject(opt) {
  const info=await inspectManaged(opt.managed);
  const config=await json(path.resolve(opt.tests));
  if(!Array.isArray(config.cases))throw Error('Test cases are required');
  for(const test of config.cases){
    const circuit=info.circuits.find(c=>c.name===test.circuit);if(!circuit)throw Error('Unknown circuit: '+test.circuit);
    validateCompilerWitnesses(info,test);validateCompilerArguments(circuit,test);
  }
  return prepareBundle(path.resolve(opt.managed),path.resolve(opt.tests),path.resolve(opt.out));
}
export const HELP=`NightPort CLI

nightport                         Guided launcher in interactive terminals
nightport ui [--plain]             Choose test, USB/wireless and APK action
nightport help <command>           Command-specific help
nightport setup [--install-apk]     Install verifier/example and check USB setup
nightport quickstart [--install-apk] Prepare and run the public BBoard example
nightport report --session <UUID>   Read a saved result (live results are automatic)
--lang en | --lang ko              English / 한국어 (or NIGHTPORT_LANG)

nightport verifier install --manifest <release.json> [--asset <local-binary>]
nightport verifier status
nightport diagnose --session <UUID> --out <new-file.json> [--include-error-text]
nightport history [--reports <reports/verified>] [--json]
nightport compare --baseline <session-id[,id...]> --candidate <session-id[,id...]> [--json]
nightport doctor --environment [--transport usb|ngrok|origin] [--compile] [--json]
nightport doctor --managed <compiled-directory> --tests <tests.json> [--json]
nightport compile --source <contract.compact> --managed <new-output-directory>
nightport inspect --managed <compiled-directory>
nightport init --managed <compiled-directory> --tests <new-tests.json> [--name demo] [--circuit name] [--witness-module <new-witnesses.mjs>]
nightport pack --managed <compiled-directory> --tests <tests.json> --out <new-bundle-directory>
nightport run --managed <compiled-directory> --tests <tests.json> --out <new-bundle-directory> [--usb [--serial <device>] | --origin https://host]
nightport run --manifest <existing-bundle/manifest.json> [--usb [--serial <device>] | --origin https://host]

Paths are relative to your current directory, not the NightPort checkout.
run requires Linux/WSL. Default transport starts ngrok automatically.
init and pack never overwrite existing output. TODO inputs must be edited.
pack only prepares artifacts; hashes, QR and reference execution are handled by the session server.
Current versions: Compact 0.31.0 / runtime 0.16.0 / Kuira 0.1.0-alpha05.
See PROJECT-CLI.md for schema, layout and limitations.`;
export async function main(args) {
  if(args.length===1&&args[0]==='--version'){console.log(CLI_VERSION);return;}
  if(args[0]==='verifier'&&!args.includes('--help')){const {verifierCli}=await import('./verifier-install.mjs');await verifierCli(args.slice(1));return;}
  if((args[0]==='help'&&args[1]==='verifier')||(args[0]==='verifier'&&args.includes('--help'))){const {VERIFIER_HELP}=await import('./verifier-install.mjs');console.log(VERIFIER_HELP);return;}
  const locale=languageArgs(args);args=locale.args;language(locale.language??'en');
  if(locale.language)process.env.NIGHTPORT_LANG=locale.language;
  if(args[0]==='compile'||(args[0]==='help'&&args[1]==='compile')){const {COMPILE_HELP,compileCli}=await import('./compile.mjs');if(args[0]==='help'||args.includes('--help')||args.includes('-h'))console.log(COMPILE_HELP);else await compileCli(args.slice(1));return;}
  if(['setup','quickstart'].includes(args[0])) {
    const {SETUP_HELP,setupCli}=await import('./setup.mjs');
    if(args.includes('--help')||args.includes('-h'))console.log(SETUP_HELP);else await setupCli(args[0],args.slice(1),main);
    return;
  }
  if(args[0]==='report') {
    const {REPORT_HELP,reportCli}=await import('./session-report.mjs');
    if(args.includes('--help')||args.includes('-h'))console.log(REPORT_HELP);else await reportCli(args.slice(1),locale.language??'en');
    return;
  }
  if(args[0]==='ui'||(args.length===0&&process.stdin.isTTY&&process.stdout.isTTY)) {
    const {launchUi}=await import('./terminal-ui.mjs');
    try {await launchUi([...(args[0]==='ui'?args.slice(1):[]),...(locale.language?['--lang',locale.language]:[])]);}catch(e){if(e.message==='CANCELLED'){console.log(t('Cancelled.'));return;}throw e;}
    return;
  }
  if((args[0]==='help'&&args[1])||(args.length>1&&args.some(a=>a==='--help'||a==='-h'))) {
    const command=args[0]==='help'?args[1]:args[0];const {COMMAND_HELP}=await import('./terminal-ui.mjs');
    if(['setup','quickstart'].includes(command)){const {SETUP_HELP}=await import('./setup.mjs');console.log(SETUP_HELP);return;}
    if(command==='report'){const {REPORT_HELP}=await import('./session-report.mjs');console.log(REPORT_HELP);return;}
    if(command==='diagnose'){const {DIAGNOSE_HELP}=await import('./diagnostics.mjs');console.log(DIAGNOSE_HELP);return;}
    if(['history','compare'].includes(command)){const {PERFORMANCE_HELP}=await import('./performance.mjs');console.log(PERFORMANCE_HELP);return;}
    if(command==='doctor'){const {DOCTOR_HELP}=await import('./doctor.mjs');const {ENV_HELP}=await import('./environment-doctor.mjs');console.log(ENV_HELP+'\n\n'+DOCTOR_HELP);return;}
    if(!COMMAND_HELP[command])throw Error('Unknown help topic: '+command);
    console.log(helpText(command,COMMAND_HELP[command]));return;
  }
  if(args[0]==='diagnose'){const {diagnosticsCli}=await import('./diagnostics.mjs');await diagnosticsCli([...args]);return;}
  if(['history','compare'].includes(args[0])){const {performanceCli}=await import('./performance.mjs');await performanceCli([...args]);return;}
  if(args[0]==='doctor'&&args.includes('--environment')){const {parseEnvironment,environmentDoctor,formatEnvironment}=await import('./environment-doctor.mjs');const opt=parseEnvironment(args);const r=await environmentDoctor(opt);console.log(opt.json?JSON.stringify(r,null,2):formatEnvironment(r,locale.language??'en'));process.exitCode=r.status==='BLOCKED'?1:0;return;}
  const opt=parseArgs([...args]);
  if(opt.command==='help'){console.log(helpText('help',HELP));return;}
  if(opt.command==='doctor'){const {doctor,formatDoctor}=await import('./doctor.mjs');const report=await doctor(opt,{inspectManaged,packProject});console.log(opt.json?JSON.stringify(report,null,2):formatDoctor(report,locale.language??'en'));process.exitCode=report.status==='BLOCKED'?1:0;return;}
  if(opt.command==='inspect'){console.log(JSON.stringify(await inspectManaged(opt.managed),null,2));return;}
  if(opt.command==='init'){console.log(JSON.stringify(await initTests(opt),null,2));return;}
  if(opt.command==='pack'){console.log(JSON.stringify(await packProject(opt),null,2));return;}
  if(process.platform==='win32')throw Error('Run nightport run in WSL, where the native verifier and ngrok are installed.');
  const manifest=opt.manifest?path.resolve(opt.manifest):(await packProject(opt)).manifest;
  await fs.access(manifest);
  const runner=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../scripts/dev-session.mjs');
  const childArgs=[runner,'--manifest',manifest];
  if(opt.usb)childArgs.push('--usb');
  if(opt.serial)childArgs.push('--serial',opt.serial);
  if(opt.origin)childArgs.push('--origin',opt.origin);
  const child=spawn(process.execPath,childArgs,{stdio:'inherit',shell:false});
  const forward=()=>{child.kill('SIGTERM');};
  process.on('SIGINT',forward);process.on('SIGTERM',forward);
  try {process.exitCode=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code??1));});}
  finally {process.off('SIGINT',forward);process.off('SIGTERM',forward);}
}
// Resolve npm-link symlinks before deciding whether this is the CLI entrypoint.
if(process.argv[1]&&await fs.realpath(process.argv[1]).catch(()=>null)===fileURLToPath(import.meta.url))main(process.argv.slice(2)).catch(e=>{console.error(t(e.message));process.exitCode=1;});
