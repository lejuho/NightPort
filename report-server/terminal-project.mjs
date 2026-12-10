// "My compiled contract" in `nightport ui`: inspect → test draft or existing tests → static check → ready to pack.
// Same functions as `nightport inspect|init|doctor|pack`; nothing here runs the contract or generates a proof.
import {t} from './terminal-i18n.mjs';
import os from 'node:os';
import path from 'node:path';

const expand=p=>path.resolve(p.replace(/^~(?=$|[\\/])/,os.homedir()));
const stamp=(d=new Date())=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('')+'-'+[d.getHours(),d.getMinutes(),d.getSeconds()].map(n=>String(n).padStart(2,'0')).join('');
export function inspectionLines(info){
 const names=list=>list.length?list.map(x=>x.name).join(', '):t('none');
 return [`Compact ${info.compiler} · runtime ${info.runtime}`,`${t('Proof circuits')}  ${names(info.circuits)}`,`${t('Witnesses')}  ${names(info.witnesses)}`];
}
// Passed checks are counted; failed ones keep the message that says what to fix.
export function doctorLines(report){
 const failed=report.checks.filter(c=>c.status==='FAIL'),passed=report.checks.length-failed.length;
 return [...failed.map(c=>`! ${c.id}: ${t(c.detail)}`),...(passed?[t('✓ Checks passed: {n}').replace('{n}',passed)]:[])];
}
// ui.ask(label) and ui.report(title,lines,items) throw BACK on Esc; ui.busy(title,line) returns a function that clears the message.
// Resolves to {managed,tests,out}; throws BACK when the user leaves from the first question.
export async function prepareContract(ui,api,title='1 / 4  Test source'){
 const LEFT=Symbol('left');
 const orLeft=async fn=>{try{return await fn();}catch(e){if(e.message!=='BACK')throw e;return LEFT;}};
 const working=async(line,fn)=>{const done=ui.busy(title,line);try{return await fn();}finally{done();}};
 for(;;){
  const managed=expand(await ui.ask('Compiled contract folder'));
  let info;
  try{info=await working('Reading the compiled contract…',()=>api.inspectManaged(managed));}
  catch(e){if(await orLeft(()=>ui.report(title,['! '+t(e.message),'',managed],[['Enter another folder',''],['Back','']]))===0)continue;throw Error('BACK');}
  const found=inspectionLines(info);
  for(let note=[];;){
   const source=await orLeft(()=>ui.report(title,[...found,...(note.length?['',...note]:[])],[['Create a test draft','A new tests.json with TODO inputs to fill in'],['Use existing tests','A tests.json you already wrote']]));
   if(source===LEFT)break;
   const entered=await orLeft(()=>ui.ask(source===0?'New tests.json path':'tests.json path'));
   if(entered===LEFT){note=[];continue;}
   const tests=expand(entered);let hint=[];
   if(source===0){
    let adapter=false;
    if(info.witnesses.length){
     const kind=await orLeft(()=>ui.report(title,[...found,'',t('This contract has witnesses. How should the tests supply them?')],[['Values in tests.json','Fixed witness results per case'],['Witness module draft','A witnesses.mjs next to tests.json to implement']]));
     if(kind===LEFT){note=[];continue;}
     adapter=kind===1;
    }
    try{
     const made=await api.initTests({managed,tests,...(adapter?{'witness-module':path.join(path.dirname(tests),path.basename(tests).replace(/\.json$/i,'')+'-witnesses.mjs')}:{})});
     hint=[t('✓ Draft saved')+'  '+made.tests,...(made.witnessModule?[t('✓ Witness module draft')+'  '+made.witnessModule]:[]),
      ...(made.needsEditing?[t('Open it in your editor, replace every TODO, then choose Check again.')]:[])];
    }catch(e){note=['! '+t(e.message)];continue;}
   }
   for(;;){
    const report=await working('Checking the contract and tests…',()=>api.doctor({managed,tests},api));
    const blocked=report.status==='BLOCKED';
    const lines=[...(blocked?[t('! These need fixing before packing.'),'']:[]),...doctorLines(report),...(hint.length?['',...hint]:blocked?['',tests]:[]),
     ...(blocked?[]:['',t('Static check only. The contract has not been executed and no proof was generated.')])];
    const next=await orLeft(()=>ui.report(title,lines,blocked?[['Check again','After saving your edits'],['Back','']]:[['Continue','Choose the phone connection next'],['Check again','']]));
    if(next===LEFT||(blocked&&next===1)){note=[];break;}
    if(!blocked&&next===0)return {managed,tests,out:path.join(path.dirname(tests),'nightport-bundle-'+stamp())};
    hint=[];
   }
  }
 }
}
