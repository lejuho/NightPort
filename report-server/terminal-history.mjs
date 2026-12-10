// "View history" in `nightport ui`: past sessions, one session's cases, diagnostics export and a two-run comparison.
// Reads existing PC reports only; nothing here starts a session or verifies a proof.
import {history,compareSessions} from './performance.mjs';
import {diagnose} from './diagnostics.mjs';
import {t} from './terminal-i18n.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const PAGE=8,CASES=9;
const two=n=>String(n).padStart(2,'0');
export const localTime=iso=>{const d=new Date(iso);return `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;};
const mark=(status,plain)=>plain?status:status==='PASS'?'✓':status==='FAIL'?'!':'–';

export function historyItem(run,plain=false){
 return [`${mark(run.status,plain)} ${localTime(run.lastUpdated).slice(5)}  ${run.contract}`,t('{n} cases').replace('{n}',run.cases.length)];
}
export function sessionLines(run,plain=false){
 const timing=c=>c.proveMs===null||c.executeMs===null?'':`  ${t('execute')} ${c.executeMs} ms · ${t('prove')} ${c.proveMs} ms`;
 const cases=run.cases.slice(0,CASES).map(c=>`${mark(c.status,plain)} ${c.caseId}${c.status==='PASS'?timing(c):plain?'':'  '+c.status}`);
 return [`${t('Session')}  ${run.session}`,`${t('Contract')}  ${run.contract}`,`${t('Result')}  ${run.status} · ${localTime(run.lastUpdated)}`,'',
  ...cases,...(run.cases.length>CASES?[t('… and {n} more').replace('{n}',run.cases.length-CASES)]:[])];
}
export function compareLines(result,older,newer){
 const percent=d=>d.medianDeltaPercent===null?'':` (${d.medianDeltaPercent>=0?'+':''}${d.medianDeltaPercent.toFixed(1)}%)`;
 const metric=(name,d)=>`${t(name)} ${d.baseline.median} → ${d.candidate.median} ms${percent(d)}`;
 return [t(result.mode==='SAME_BUNDLE_REPEAT'?'Same bundle, run twice':'The bundle changed between these runs'),
  `${localTime(older.lastUpdated)} → ${localTime(newer.lastUpdated)}`,'',
  ...result.cases.slice(0,CASES).map(c=>`${c.caseId}  ${metric('prove',c.proveMs)} · ${metric('execute',c.executeMs)}`),'',
  t('Timings are reported by the phone. With one run on each side this is a description, not a regression verdict.'),
  t('Full detail: nightport compare --json')];
}

// ui.report(title,lines,items) resolves to the chosen index and throws BACK on Esc; ui.busy(title,line) returns a function that clears the message.
export async function browseHistory(ui,root=fileURLToPath(new URL('./reports/verified',import.meta.url))){
 const choose=async(title,lines,items)=>{try{return await ui.report(title,lines,items);}catch(e){if(e.message!=='BACK')throw e;return -1;}};
 // A paged list ending in Back. Resolves to the picked entry, or null when the user leaves.
 const pickRun=async(title,lines,runs)=>{
  for(let page=0;;){
   const shown=runs.slice(page*PAGE,(page+1)*PAGE),older=(page+1)*PAGE<runs.length;
   const items=[...shown.map(r=>historyItem(r,ui.plain)),...(older?[['Older runs','']]:[]),...(page?[['Newer runs','']]:[]),['Back','']];
   const i=await choose(title,lines,items);
   if(i<0||i===items.length-1)return null;
   if(i<shown.length)return shown[i];
   page+=older&&i===shown.length?1:-1;
  }
 };
 const done=ui.busy('History','Reading reports…');
 let data;try{data=await history(root);}catch(e){if(e.code!=='ENOENT')throw e;data={runs:[],errors:[]};}finally{done();}
 const {runs,errors}=data;
 if(!runs.length){await choose('History',['No runs recorded yet. Results appear here after a session finishes.'],[['Back','']]);return;}
 const summary=[t('{n} runs, newest first').replace('{n}',runs.length),...(errors.length?[t('Unreadable reports not shown: {n}. Details: nightport history --json').replace('{n}',errors.length)]:[])];
 for(;;){
  const run=await pickRun('History',summary,runs);
  if(!run)return;
  for(let note=[];;){
   const action=await choose('Run details',[...sessionLines(run,ui.plain),...(note.length?['',...note]:[])],
    [['Export diagnostics','Save a JSON file in the current folder'],['Compare with another run','Timings of two passing runs'],['Back','']]);
   if(action!==0&&action!==1)break;
   if(action===0){
    const out=path.resolve(`nightport-diagnostics-${run.session.slice(0,8)}.json`);
    try{
     await fs.writeFile(out,JSON.stringify(await diagnose({reports:root,session:run.session}),null,2)+'\n',{flag:'wx',mode:0o600});
     note=[t('✓ Saved')+'  '+out,t('Inputs, private state, tokens and raw error text are left out. Review the file before sharing it.')];
    }catch(e){note=[e.code==='EEXIST'?t('! This file already exists:')+' '+out:'! '+t(e.message)];}
    continue;
   }
   const others=runs.filter(r=>r.session!==run.session&&r.status==='PASS'&&r.contract===run.contract);
   if(run.status!=='PASS'||!others.length){note=[t(run.status!=='PASS'?'! Only passing runs can be compared.':'! There is no other passing run of this contract to compare with.')];continue;}
   const other=await pickRun('Compare with',[`${t('Contract')}  ${run.contract}`,t('Choose the run to compare with.')],others);
   if(!other){note=[];continue;}
   const [older,newer]=[run,other].sort((a,b)=>a.lastUpdated.localeCompare(b.lastUpdated));
   let lines;try{lines=compareLines(compareSessions([older],[newer]),older,newer);}catch(e){lines=['! '+t(e.message)];}
   await choose('Comparison',lines,[['Back','']]);
   note=[];
  }
 }
}
