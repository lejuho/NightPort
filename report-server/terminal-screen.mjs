// Full-screen layout for `nightport ui`: logo header, progress/selection panel, question panel, key bar.
// terminal-ui.mjs falls back to its line-by-line menus for --plain, NO_COLOR and small terminals.
import {t,clipColumns,textColumns} from './terminal-i18n.mjs';
import readline from 'node:readline';

const LETTERS={
 N:['███╗   ██╗','████╗  ██║','██╔██╗ ██║','██║╚██╗██║','██║ ╚████║','╚═╝  ╚═══╝'],
 I:['██╗','██║','██║','██║','██║','╚═╝'],
 G:[' ██████╗ ','██╔════╝ ','██║  ███╗','██║   ██║','╚██████╔╝',' ╚═════╝ '],
 H:['██╗  ██╗','██║  ██║','███████║','██╔══██║','██║  ██║','╚═╝  ╚═╝'],
 T:['████████╗','╚══██╔══╝','   ██║   ','   ██║   ','   ██║   ','   ╚═╝   '],
 P:['██████╗ ','██╔══██╗','██████╔╝','██╔═══╝ ','██║     ','╚═╝     '],
 O:[' ██████╗ ','██╔═══██╗','██║   ██║','██║   ██║','╚██████╔╝',' ╚═════╝ '],
 R:['██████╗ ','██╔══██╗','██████╔╝','██╔══██╗','██║  ██║','╚═╝  ╚═╝']
};
export const LOGO=Array.from({length:6},(_,row)=>[...'NIGHTPORT'].map(c=>LETTERS[c][row]).join(''));

// design/design.md colours. Text stays on the terminal's own foreground so light themes remain readable;
// the hairline is brightened because it sits on the terminal background, not on our canvas.
const rich=()=>/truecolor|24bit/i.test(process.env.COLORTERM??'')||!!process.env.WT_SESSION;
const fg=(rgb,fallback)=>rich()?`\x1b[38;2;${rgb.join(';')}m`:`\x1b[38;5;${fallback}m`;
const RESET='\x1b[0m',BOLD='\x1b[1m';
const style=()=>({
 accent:fg([124,140,255],105),muted:fg([130,136,165],103),line:fg([74,80,120],60),
 success:fg([63,184,104],71),danger:fg([240,97,109],203),
 logo:[[196,203,255],[172,182,255],[148,161,255],[124,140,255],[101,117,240],[79,95,224]].map((c,i)=>fg(c,[189,147,147,105,105,63][i]))
});

// Wraps to a column budget, breaking on spaces where possible and inside long words (paths, commands) otherwise.
export function wrap(text,columns){
 const out=[];
 for(const paragraph of String(text).split('\n')){
  let line='';
  for(let word of paragraph.split(' ')){
   while(textColumns(word)>columns){
    if(line){out.push(line);line='';}
    const head=clipColumns(word,columns);out.push(head);word=word.slice(head.length);
   }
   if(!line)line=word;
   else if(textColumns(line)+1+textColumns(word)<=columns)line+=' '+word;
   else{out.push(line);line=word;}
  }
  out.push(line);
 }
 return out;
}

// One row of exactly `columns` visible cells from [style,text] segments; overflow ends in an ellipsis.
function cells(segments,columns){
 let out='',used=0;
 for(const [sgr,text] of segments){
  if(used>=columns)break;
  let part=clipColumns(text,columns-used);
  if(part!==text&&columns-used>=1)part=clipColumns(text,columns-used-1)+'…';
  out+=(sgr?sgr+part+RESET:part);used+=textColumns(part);
 }
 return out+' '.repeat(Math.max(0,columns-used));
}

// Pure: turns the launcher state into screen rows. Every row is the same visible width.
export function frame(state,columns=80,rows=24){
 const S=style(),W=Math.max(60,Math.min(columns,104)-2),LW=W>=96?40:32,RW=W-LW-1;
 const edge=s=>S.line+s+RESET;
 const top=(w,title='')=>{const label=title?' '+clipColumns(title,w-6)+' ':'';return edge('╭─')+(label?S.accent+BOLD+label+RESET:'')+edge('─'.repeat(Math.max(0,w-3-textColumns(label)))+'╮');};
 const bottom=w=>edge('╰'+'─'.repeat(w-2)+'╯');
 const divider=(w,title)=>{const label=' '+title+' ';return edge('├─')+S.muted+label+RESET+edge('─'.repeat(Math.max(0,w-3-textColumns(label)))+'┤');};
 const row=(w,segments)=>edge('│')+' '+cells(segments,w-4)+' '+edge('│');
 const lines=[];
 const big=rows>=28&&W>=textColumns(LOGO[0])+4;
 lines.push(top(W));
 if(big){LOGO.forEach((l,i)=>lines.push(row(W,[[S.logo[i],l]])));lines.push(row(W,[[S.muted,state.tagline]]));}
 else lines.push(row(W,[[S.accent+BOLD,'N I G H T P O R T'],['','   '],[S.muted,state.tagline]]));
 lines.push(bottom(W));

 const left=[];
 state.stages.forEach((name,i)=>left.push(i===state.stage?[[S.accent+BOLD,'● '+name]]:[[S.muted,'○ '+name]]));
 const picked=state.summary.map(([label,value])=>[[S.success,'✓ '],[S.muted,label+'  '],['',value]]);

 const right=[[]];
 for(const text of state.body)for(const l of wrap(text,RW-4))right.push([[text.startsWith('!')?S.danger:text.startsWith('✓')?S.success:'',l]]);
 if(state.body.length)right.push([]);
 if(state.input){
  right.push([[S.muted,state.input.label]]);
  // Keep the caret visible: show the tail of a value that is wider than the panel.
  let shown=[...state.input.value];while(textColumns(shown.join(''))>RW-8)shown.shift();
  right.push([[S.accent+BOLD,'› '],['',shown.join('')],['\x1b[7m',' ']]);
 }else{
  const labelWidth=Math.max(0,...state.items.map(([label])=>textColumns(label)));
  state.items.forEach(([label,detail],i)=>{
   const padded=label+' '.repeat(labelWidth-textColumns(label));
   right.push(i===state.selected?[[S.accent+BOLD,'› '+padded],[S.muted,detail?'   '+detail:'']]:[['','  '+padded],[S.muted,detail?'   '+detail:'']]);
  });
 }
 // The question must stay reachable: when the message is too long for the panel, the message is cut, not the choices.
 const fit=height=>{
  const question=state.input?2:state.items.length,room=height-3-question;
  const message=right.length-question;
  if(message>room&&room>=2)right.splice(room-1,message-(room-1),[[S.muted,'…']]);
 };

 const available=Math.max(6,rows-lines.length-1);
 const height=Math.min(available,Math.max(14,left.length+1+Math.max(1,picked.length)+2,right.length+3));
 fit(height);
 for(let i=0;i<height;i++){
  let l,r;
  if(i===0){l=top(LW,state.labels.progress);r=top(RW,state.title);}
  else if(i===height-1){l=bottom(LW);r=bottom(RW);}
  else{
   const n=i-1;
   if(n<left.length)l=row(LW,left[n]);
   else if(n===left.length)l=divider(LW,state.labels.selected);
   else l=row(LW,picked[n-left.length-1]??(n===left.length+1&&!picked.length?[[S.muted,'—']]:[]));
   r=row(RW,right[n]??[]);
  }
  lines.push(l+' '+r);
 }
 const status=state.status??'',hint=clipColumns(state.hint.trim(),W-2-textColumns(status)-2);
 lines.push(' '+S.muted+hint+' '.repeat(Math.max(1,W-1-textColumns(hint)-textColumns(status)))+status+RESET);
 return lines.slice(0,rows).map(l=>' '+l);
}

const CHOOSE_FIRST=' ↑/↓ select · Enter continue · Esc cancel',CHOOSE=' ↑/↓ select · Enter continue · Esc back · q cancel',TYPE=' Type or paste · Enter continue · Esc back';

export function createScreen({out=process.stdout,inp=process.stdin}={}){
 const state={summary:[],stage:0,title:'',body:[],items:[],selected:0,input:null,hint:''};
 let open=false,wasRaw=false;
 const view=()=>({...state,
  title:t(state.title),body:state.body.map(t),items:state.items.map(([label,detail])=>[t(label),t(detail)]),
  input:state.input&&{label:t(state.input.label),value:state.input.value},hint:t(state.hint),
  summary:state.summary.map(([label,value])=>[t(label),value]),
  status:state.summary.find(([label])=>label==='Connection')?.[1]??'',
  tagline:t('Mobile circuit test runner'),stages:t('Configure > Scan QR > Prove on phone > Verify on PC').split(' > '),
  labels:{progress:t('Progress'),selected:t('Selected')}});
 const render=()=>{if(open)out.write('\x1b[H'+frame(view(),out.columns??80,out.rows??24).map(l=>l+'\x1b[K').join('\n')+'\x1b[J');};
 const close=()=>{if(!open)return;open=false;out.off('resize',render);inp.setRawMode(wasRaw??false);inp.pause();out.write('\x1b[?25h\x1b[?1049l');};
 const start=()=>{if(open)return;open=true;wasRaw=inp.isRaw;readline.emitKeypressEvents(inp);inp.setRawMode(true);out.write('\x1b[?1049h\x1b[?25l');out.on('resize',render);process.once('exit',close);};
 // Resolves or rejects once `key` calls done(); the keyboard is released between questions.
 const prompt=key=>new Promise((resolve,reject)=>{
  start();inp.resume();render();
  const done=(error,value)=>{inp.off('keypress',handler);inp.pause();error?reject(error):resolve(value);};
  const handler=(str,k={})=>{if(k.ctrl&&k.name==='c')return done(Error('CANCELLED'));key(str,k,done);render();};
  inp.on('keypress',handler);
 });
 return {
  // A title starting with "!" is a problem report: it is shown as the message and the panel keeps its title.
  choose(title,items,first=false,body=[]){
   if(title.startsWith('!'))body=[title,...body];else state.title=title;
   Object.assign(state,{body,items,selected:0,input:null,hint:first?CHOOSE_FIRST:CHOOSE});
   return prompt((str,k,done)=>{
    if(str==='q')return done(Error('CANCELLED'));
    if(k.name==='escape'||k.name==='left')return done(Error(first?'CANCELLED':'BACK'));
    if(k.name==='up')state.selected=(state.selected+items.length-1)%items.length;
    else if(k.name==='down')state.selected=(state.selected+1)%items.length;
    else if(k.name==='return')done(null,state.selected);
   });
  },
  input(label){
   Object.assign(state,{body:[],items:[],input:{label,value:''},hint:TYPE});
   return prompt((str,k,done)=>{
    const field=state.input;
    if(k.name==='escape')return done(Error('BACK'));
    if(k.name==='return'){const value=field.value.trim();return value?done(null,value):done(Error('BACK'));}
    if(k.name==='backspace')field.value=[...field.value].slice(0,-1).join('');
    else if(k.ctrl&&k.name==='u')field.value='';
    else if(str&&!k.ctrl&&!k.meta&&[...str].every(c=>c>=' '&&c!=='\x7f'))field.value+=str;
   });
  },
  // Shows a message with no question, for work that blocks until it finishes.
  show(title,body){Object.assign(state,{title,body,items:[],input:null,hint:''});start();render();},
  kept(label,value){state.summary.push([label,value]);render();return 1;},
  erase(count){while(count-->0)state.summary.pop();},
  summary:()=>state.summary.map(([label,value])=>[t(label),value]),
  close
 };
}
