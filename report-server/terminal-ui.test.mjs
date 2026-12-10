import test from 'node:test';
import assert from 'node:assert/strict';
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
