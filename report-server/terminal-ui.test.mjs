import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {plan,originValue,FIXTURES,COMMAND_HELP,walk,adbDevices,rowsOf} from './terminal-ui.mjs';
const env={root:'/mnt/c/My Project',windowsProject:'C:\\My Project',distro:'Ubuntu-24.04'};
test('Windows USB plan explicitly selects distro and preserves argument boundaries',()=>{
 const p=plan({fixture:'rollback',transport:'usb',rebuild:true},env);
 assert.equal(p.exe,'powershell.exe');assert.ok(p.args.includes('-Usb'));assert.ok(p.args.includes('-RebuildApk'));assert.ok(p.args.includes('Ubuntu-24.04'));assert.ok(p.args.includes('C:\\My Project\\scripts\\dev.ps1'));
});
test('manifest paths are passed as a single argument, never shell-expanded',()=>{
 const manifest='/tmp/my bundle/$(touch nope)/manifest.json';const p=plan({manifest,transport:'ngrok'},env);
 assert.equal(p.args[p.args.indexOf('-Manifest')+1],manifest);assert.ok(!p.args.includes('-Usb'));assert.ok(!p.args.includes('-RebuildApk'));
});
test('native Linux USB setup is explicit and does not start ngrok',()=>{
 const p=plan({fixture:'hello',transport:'usb'}, {root:'/repo'});assert.equal(p.usbSetup,true);assert.ok(p.args.includes('--usb'));
 assert.throws(()=>plan({fixture:'hello',transport:'usb',rebuild:true},{root:'/repo'}));
});
test('reject malformed selections and origins before launch',()=>{
 for(const x of ['http://localhost','https://u:p@host','https://host/path','https://host/?token=x'])assert.throws(()=>originValue(x));
 assert.equal(originValue('https://demo.ngrok-free.dev/'),'https://demo.ngrok-free.dev');
 assert.throws(()=>plan({fixture:'../bad',transport:'usb'},env));assert.throws(()=>plan({fixture:'hello',manifest:'/a',transport:'usb'},env));
});
test('help covers guided and scriptable workflows',()=>{assert.equal(FIXTURES.length,10);for(const key of ['inspect','init','pack','run','ui'])assert.ok(COMMAND_HELP[key]);});
test('back returns to the previous step that ran, skips inapplicable steps, and cancels on the first',async()=>{
 const seen=[],erased=[];let backs=1,skip=true;
 const steps=[
  {run:async first=>{seen.push('a'+(first?'*':''));return 1;}},
  {when:()=>!skip,run:async()=>{seen.push('skipped');}},
  {run:async()=>{seen.push('b');return 3;}},
  {run:async first=>{seen.push('c');assert.equal(first,false);if(backs-->0)throw Error('BACK');}}
 ];
 await walk(steps,rows=>erased.push(rows));
 assert.deepEqual(seen,['a*','b','c','b','c']);assert.deepEqual(erased,[3]);
 await assert.rejects(walk([{run:async()=>{throw Error('BACK');}}]),/CANCELLED/);
 await assert.rejects(walk([{run:async()=>{throw Error('boom');}}]),/boom/);
});
test('adb device parsing counts only authorized devices; row counting follows wrapping and Hangul width',()=>{
 assert.deepEqual(adbDevices('List of devices attached\nR5CT123\tdevice\r\nemulator-5554\tunauthorized\nX9\toffline\n\n'),['R5CT123']);
 assert.deepEqual(adbDevices(''),[]);
 assert.equal(rowsOf('ab\ncd',80),2);assert.equal(rowsOf('',80),1);assert.equal(rowsOf('x'.repeat(81),80),2);assert.equal(rowsOf('가'.repeat(41),80),2);
});

test('full-screen frame keeps every row the same width and inside the terminal',async()=>{
 const {frame,wrap,LOGO}=await import('./terminal-screen.mjs');
 const {textColumns}=await import('./terminal-i18n.mjs');
 const strip=s=>s.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g,'');
 assert.equal(new Set(LOGO.map(textColumns)).size,1);
 const state={summary:[['테스트','내장 샘플 · Hello World'],['연결','USB 유선 · R3CW60L3Y8Y']],stage:0,title:'2 / 4  폰 연결',
  body:['! 인증된 Android 기기가 없습니다. 폰을 연결하고 USB 디버깅을 허용하세요.'],items:[['다시 확인',''],['연결 방식 변경','아주 긴 설명 '.repeat(20)]],
  selected:1,input:null,hint:' ↑/↓ 선택 · Enter 다음 · Esc 이전 · q 취소',status:'USB',tagline:'모바일 회로 테스트 도구',
  stages:['설정','QR 스캔','폰에서 증명','PC에서 검증'],labels:{progress:'진행',selected:'선택한 값'}};
 for(const [columns,rows] of [[80,22],[80,24],[100,30],[200,60]]){
  const lines=frame(state,columns,rows).map(strip);
  assert.ok(lines.length<=rows);
  assert.equal(new Set(lines.map(textColumns)).size,1,`${columns}x${rows}`);
  assert.ok(textColumns(lines[0])<columns);
  assert.ok(lines.some(l=>l.includes('› 연결 방식 변경')));
 }
 assert.ok(frame(state,100,30).map(strip).some(l=>l.includes('███')));
 assert.ok(!frame(state,80,24).map(strip).some(l=>l.includes('███')));
 const typed=frame({...state,body:[],items:[],input:{label:'manifest.json 경로',value:'/a/'+'x'.repeat(300)}},80,24).map(strip);
 assert.equal(new Set(typed.map(textColumns)).size,1);
 assert.deepEqual(wrap('aa bb cccccc',5),['aa bb','ccccc','c']);
 assert.ok(wrap('한글 문장을 좁은 폭으로 나눕니다',10).every(l=>textColumns(l)<=10));
});
test('environment lines keep passes short and failures actionable',async()=>{
 const {environmentLines}=await import('./terminal-ui.mjs');
 const {environmentDoctor}=await import('./environment-doctor.mjs');
 const r=await environmentDoctor({transport:'ngrok',compile:false},{platform:'linux',node:'22.23.5',probe:()=>false,checkFile:async()=>{}});
 const ko=environmentLines(r.checks,'ko');
 assert.deepEqual(ko.slice(0,2),['✓ node','✓ execution-shell']);
 assert.ok(ko.some(l=>l.startsWith('– compact: ')));
 assert.ok(ko.some(l=>l.startsWith('! ngrok: ')&&l.includes('PATH에 등록하세요')));
 assert.ok(environmentLines(r.checks,'en',true).some(l=>l.startsWith('FAIL ngrok: ngrok must be on PATH')));
 assert.ok(environmentLines(r.checks,'en',true).includes('PASS node'));
});
test('a long message never pushes the choices out of the panel',async()=>{
 const {frame}=await import('./terminal-screen.mjs');
 const strip=s=>s.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g,'');
 const state={summary:[],stage:0,title:'History',body:Array.from({length:40},(_,i)=>'line '+i),items:[['First',''],['Back','']],selected:1,input:null,hint:'',status:'',tagline:'',stages:['a','b','c','d'],labels:{progress:'Progress',selected:'Selected'}};
 for(const [columns,rows] of [[80,22],[100,30]]){
  const lines=frame(state,columns,rows).map(strip);
  assert.ok(lines.some(l=>l.includes('› Back')),`${columns}x${rows}`);assert.ok(lines.some(l=>l.includes('  First')));
  assert.ok(lines.some(l=>l.includes('line 0')));assert.ok(lines.some(l=>l.includes('…')));assert.ok(!lines.some(l=>l.includes('line 39')));
 }
});
test('history view: list rows, case lines and comparison text',async()=>{
 const {historyItem,sessionLines,compareLines,browseHistory}=await import('./terminal-history.mjs');
 const run={session:'11111111-1111-1111-1111-111111111111',contract:'demo',status:'PASS',lastUpdated:'2026-12-10T10:00:00.000Z',
  cases:[{caseId:'post',status:'PASS',executeMs:48,proveMs:1352},{caseId:'rejected',status:'PASS',executeMs:null,proveMs:null},{caseId:'late',status:'NOT_RUN',executeMs:null,proveMs:null}]};
 assert.match(historyItem(run)[0],/^✓ \d\d-\d\d \d\d:\d\d  demo$/);assert.equal(historyItem(run)[1],'3 cases');
 assert.match(historyItem({...run,status:'FAIL'},true)[0],/^FAIL /);
 const lines=sessionLines(run);
 assert.ok(lines.includes('✓ post  execute 48 ms · prove 1352 ms'));assert.ok(lines.includes('✓ rejected'));assert.ok(lines.includes('– late  NOT_RUN'));
 const stat=v=>({n:1,min:v,median:v,p95:v,max:v});
 const compared=compareLines({mode:'SAME_BUNDLE_REPEAT',cases:[{caseId:'post',
  proveMs:{baseline:stat(2000),candidate:stat(1500),medianDeltaMs:-500,medianDeltaPercent:-25},
  executeMs:{baseline:stat(0),candidate:stat(5),medianDeltaMs:5,medianDeltaPercent:null}}]},run,{...run,lastUpdated:'2026-12-10T11:00:00.000Z'});
 assert.equal(compared[0],'Same bundle, run twice');assert.ok(compared.includes('post  prove 2000 → 1500 ms (-25.0%) · execute 0 → 5 ms'));
 assert.ok(compared.some(l=>l.includes('not a regression verdict')));
 // An empty or missing reports directory is a normal first-run state, not an error.
 const seen=[];await browseHistory({plain:false,busy:()=>()=>{},report:async(title,body,items)=>{seen.push([title,body,items]);return 0;}},'/nonexistent/nightport-reports');
 assert.equal(seen.length,1);assert.match(seen[0][1][0],/No runs recorded yet/);
});
test('my-contract flow: retry a bad folder, draft, blocked check, then ready with a new bundle path',async()=>{
 const {prepareContract,inspectionLines,doctorLines}=await import('./terminal-project.mjs');
 const info={compiler:'0.31.0',runtime:'0.16.0',circuits:[{name:'advance'}],witnesses:[]};
 assert.deepEqual(inspectionLines(info),['Compact 0.31.0 · runtime 0.16.0','Proof circuits  advance','Witnesses  none']);
 assert.deepEqual(doctorLines({checks:[{id:'a',status:'PASS',detail:'x'},{id:'case-0',status:'FAIL',detail:'Unknown circuit: z'},{id:'b',status:'PASS',detail:'y'}]}),['! case-0: Unknown circuit: z','✓ Checks passed: 2']);
 const bad=path.resolve('/bad'),good=path.resolve('/good'),tests=path.resolve('/work/tests.json');
 const answers=['/bad','/good','/work/tests.json'],screens=[],calls=[];let doctors=0;
 const picks=[1,0,1,0,1,0,0]; // type a path, choose another folder, type a path, create a draft, type a path, check again, continue
 const ui={plain:false,busy:()=>()=>{},ask:async()=>answers.shift(),report:async(title,lines,items)=>{screens.push({lines,items:items.map(i=>i[0])});return picks.shift();}};
 const api={files:{find:async()=>[]},inspectManaged:async p=>{if(p===bad)throw Error('Unsupported artifact: x');return info;},
  initTests:async o=>{calls.push(o);return {tests:o.tests,cases:1,needsEditing:true};},
  doctor:async()=>({status:doctors++?'READY_FOR_DEVICE_TEST':'BLOCKED',checks:[{id:'case-0',status:doctors>1?'PASS':'FAIL',detail:'Unsupported argument kind'}]})};
 const result=await prepareContract(ui,api);
 assert.equal(result.managed,good);assert.equal(result.tests,tests);
 assert.equal(path.dirname(result.out),path.dirname(tests));
 assert.match(path.basename(result.out),/^nightport-bundle-\d{8}-\d{6}$/);
 assert.deepEqual(calls,[{managed:good,tests}]);
 assert.equal(answers.length,0);assert.equal(doctors,2);
 assert.deepEqual(screens[0].items,['Browse folders','Type a path']);assert.ok(screens[1].lines[0].startsWith('! Unsupported artifact'));
 assert.deepEqual(screens[5].items,['Check again','Back']);assert.ok(screens[5].lines.some(l=>l.includes('replace every TODO')));
 assert.deepEqual(screens[6].items,['Continue','Check again']);assert.ok(screens[6].lines.some(l=>l.includes('Static check only')));
 // Esc on the first question leaves the flow.
 await assert.rejects(prepareContract({...ui,report:async()=>{throw Error('BACK');}},api),/BACK/);
});


test('Korean help exposes integrated commands and published package support',async()=>{
 const {KO_HELP}=await import('./terminal-i18n.mjs');
 for(const command of ['setup','quickstart','report','history','diagnose','doctor','compile','verifier'])assert.ok(KO_HELP.help.includes('nightport '+command));
 assert.ok(!KO_HELP.help.includes('npm에 배포된 패키지가 아닙니다'));
 assert.ok(!KO_HELP.run.includes('설정이 별도로 필요'));
});
