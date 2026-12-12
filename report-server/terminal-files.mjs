// Choosing a project path in `nightport ui`: candidates found under the current folder, a folder browser, or typing.
// Read-only: lists folders and reads small JSON files to recognise them. Nothing is created or changed here.
import {t,textColumns} from './terminal-i18n.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PAGE=8,SKIP=new Set(['node_modules','target','dist','.gradle']);
export const expand=p=>path.resolve(p.replace(/^~(?=$|[\\/])/,os.homedir()));
const hidden=name=>name.startsWith('.')||SKIP.has(name);
const two=n=>String(n).padStart(2,'0');
const when=ms=>{const d=new Date(ms);return `${two(d.getMonth()+1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;};
// Paths are told apart by their end, so a long one loses its beginning.
export function tail(text,columns=44){if(textColumns(text)<=columns)return text;let out=Array.from(text);while(textColumns(out.join(''))>columns-1)out.shift();return '…'+out.join('');}
// Room for a path next to its date in the right panel: 53 columns wide at 100, 41 at 80.
const room=()=>(process.stdout.columns||100)>=100?36:24;
const near=(root,p)=>{const r=path.relative(root,p);return !r?'.':r.startsWith('..')||path.isAbsolute(r)?p:'./'+r.split(path.sep).join('/');};

const exists=p=>fs.access(p).then(()=>true,()=>false);
export const isManaged=async dir=>(await fs.stat(path.join(dir,'compiler','contract-info.json')).catch(()=>null))?.isFile()??false;
async function jsonOf(file,limit=1024*1024){
 try{const st=await fs.stat(file);if(!st.isFile()||st.size>limit)return null;return JSON.parse((await fs.readFile(file,'utf8')).replace(/^﻿/,''));}catch{return null;}
}
// What each kind of path looks like on disk.
export const KINDS={
 managed:{folder:true,is:isManaged},
 tests:{folder:false,is:async file=>{if(!/\.json$/i.test(file)||/(^|[\\/])(package(-lock)?|tsconfig|manifest|contract-info)\.json$/i.test(file))return false;const j=await jsonOf(file);return !!j&&j.schema===1&&Array.isArray(j.cases)&&j.cases.every(c=>typeof c?.circuit==='string');}},
 manifest:{folder:false,is:async file=>{if(path.basename(file)!=='manifest.json')return false;const j=await jsonOf(file,8*1024*1024);return !!j&&j.schema===2&&Array.isArray(j.cases);}}
};
// Breadth-first under `root`, newest first. Bounded so a huge tree cannot stall the launcher.
export async function findCandidates(root,kind,{depth=5,visits=4000,limit=24}={}){
 const {folder,is}=KINDS[kind],found=[];let seen=0,queue=[[root,0]];
 while(queue.length&&seen<visits&&found.length<limit){
  const [dir,level]=queue.shift();let entries;
  try{entries=await fs.readdir(dir,{withFileTypes:true});}catch{continue;}
  if(folder&&await is(dir)){found.push(dir);continue;}
  // Compiled output and packed bundles hold generated JSON, not test settings.
  if(!folder&&kind==='tests'&&(await isManaged(dir)||await exists(path.join(dir,'manifest.json'))))continue;
  for(const e of entries){
   if(++seen>visits||found.length>=limit)break;
   if(hidden(e.name))continue;
   const full=path.join(dir,e.name);
   if(e.isDirectory()){if(level<depth)queue.push([full,level+1]);}
   else if(!folder&&e.isFile()&&await is(full))found.push(full);
  }
 }
 const dated=await Promise.all(found.map(async p=>({path:p,mtime:(await fs.stat(p).catch(()=>({mtimeMs:0}))).mtimeMs})));
 return dated.sort((a,b)=>b.mtime-a.mtime);
}
// One folder's entries for the browser: sub-folders first, then the files this kind accepts.
export async function listFolder(dir,kind){
 const {folder,is}=KINDS[kind],out=[];
 for(const e of (await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  if(hidden(e.name))continue;
  const full=path.join(dir,e.name);let stat;try{stat=await fs.stat(full);}catch{continue;}
  if(stat.isDirectory())out.push({path:full,name:e.name+'/',dir:true,match:folder&&await is(full)});
  else if(!folder&&stat.isFile()&&/\.json$/i.test(e.name))out.push({path:full,name:e.name,dir:false,match:await is(full)});
 }
 return out.sort((a,b)=>Number(b.dir)-Number(a.dir));
}

const WORDS={
 managed:{found:'Compiled contracts found under this folder',none:'No compiled contract was found under this folder.',type:'Compiled contract folder',match:'compiled contract',hint:'A compiled contract folder contains compiler/contract-info.json.'},
 tests:{found:'Test files found under this folder',none:'No NightPort test file was found under this folder.',type:'tests.json path',match:'NightPort tests',hint:'Choose a .json file with schema 1 test cases.'},
 manifest:{found:'Bundles found under this folder',none:'No bundle manifest was found under this folder.',type:'Manifest path',match:'bundle manifest',hint:'Choose the manifest.json inside a packed bundle.'}
};
// ui.report(title,lines,items) and ui.ask(label) throw BACK on Esc. Resolves to an absolute path; throws BACK when the user leaves.
export async function pickPath(ui,{title,kind,root=process.cwd(),find=findCandidates,list=listFolder}){
 const words=WORDS[kind],LEFT=Symbol('left');
 const orLeft=async fn=>{try{return await fn();}catch(e){if(e.message!=='BACK')throw e;return LEFT;}};
 // A long list is shown a page at a time; `extra` choices stay at the end of every page.
 const paged=async(lines,entries,extra)=>{
  for(let page=0;;){
   const shown=entries.slice(page*PAGE,(page+1)*PAGE),more=(page+1)*PAGE<entries.length;
   const items=[...shown.map(e=>e.item),...(more?[['More','']]:[]),...(page?[['Previous','']]:[]),...extra];
   const i=await ui.report(title,lines,items);
   if(i<shown.length)return shown[i].value;
   const rest=i-shown.length;
   if(more&&rest===0){page++;continue;}
   if(page&&rest===(more?1:0)){page--;continue;}
   return extra[rest-(more?1:0)-(page?1:0)][2];
  }
 };
 const browse=async()=>{
  for(let dir=root;;){
   let entries;try{entries=await list(dir,kind);}catch{entries=[];}
   const here=KINDS[kind].folder&&await KINDS[kind].is(dir);
   const rows=[...(here?[{item:['Use this folder',words.match],value:{pick:dir}}]:[]),
    ...(path.dirname(dir)!==dir?[{item:['../','Parent folder'],value:{enter:path.dirname(dir)}}]:[]),
    ...entries.map(e=>({item:[tail(e.name,room()-8),e.match?words.match:''],value:e.dir&&!e.match?{enter:e.path}:e.dir||e.match?{pick:e.path}:{other:e.path}}))];
   const chosen=await orLeft(()=>paged([tail(dir,60),'',words.hint],rows,[['Back','',{back:true}]]));
   if(chosen===LEFT||chosen.back)return null;
   if(chosen.enter){dir=chosen.enter;continue;}
   // A .json file that does not look like this kind is still the user's call; the caller validates it.
   return chosen.pick??chosen.other;
  }
 };
 for(;;){
  const done=ui.busy(title,'Looking in this folder…');
  let found;try{found=await find(root,kind);}finally{done();}
  // A bundle is named by its folder; every manifest is called manifest.json.
  const shown=p=>kind==='manifest'?path.dirname(p):p;
  const rows=found.map(f=>({item:[tail(near(root,shown(f.path))+(kind==='manifest'?'/':''),room()),f.mtime?when(f.mtime):''],value:{pick:f.path}}));
  const chosen=await paged([found.length?words.found:words.none,tail(root,60)],rows,[['Browse folders','',{browse:true}],['Type a path','',{type:true}]]);
  if(chosen.pick)return chosen.pick;
  if(chosen.browse){const picked=await browse();if(picked)return picked;continue;}
  const typed=await orLeft(()=>ui.ask(words.type));
  if(typed!==LEFT)return expand(typed);
 }
}
// A path for a file that does not exist yet: a free name in the current folder, or one the user types.
export async function pickNewFile(ui,{title,root=process.cwd(),base='nightport-tests',label='New tests.json path',lines=[]}){
 let name=base+'.json';for(let n=2;await exists(path.join(root,name));n++)name=`${base}-${n}.json`;
 for(;;){
  const i=await ui.report(title,lines,[[t('Create {name}').replace('{name}','./'+name),''],['Type a path','']]);
  if(i===0)return path.join(root,name);
  try{return expand(await ui.ask(label));}catch(e){if(e.message!=='BACK')throw e;}
 }
}
