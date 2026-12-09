import test from 'node:test';
import assert from 'node:assert/strict';
import {languageArgs,language,t,helpText,clipColumns,KO_HELP} from './terminal-i18n.mjs';
import {FIXTURES,COMMAND_HELP} from './terminal-ui.mjs';
test('language is explicit, environment-aware, and leaves CLI options intact',()=>{
 assert.deepEqual(languageArgs(['run','--usb','--lang','ko'],{}),{args:['run','--usb'],language:'ko'});
 assert.equal(languageArgs(['help'],{NIGHTPORT_LANG:'ko'}).language,'ko');
 assert.equal(languageArgs(['--lang','en'],{NIGHTPORT_LANG:'ko'}).language,'en');
 assert.equal(languageArgs([],{}).language,null);
 for(const args of [['--lang'],['--lang','zh'],['--lang','ko','--lang','en']])assert.throws(()=>languageArgs(args,{}));
});
test('all fixture descriptions and command help have Korean translations',()=>{
 language('ko');for(const [,label,description] of FIXTURES){if(label!=='Hello World')assert.notEqual(t(label),label);assert.notEqual(t(description),description);}
 for(const key of Object.keys(COMMAND_HELP)){assert.ok(KO_HELP[key]);assert.match(helpText(key,COMMAND_HELP[key]),/[가-힣]/);}
 assert.equal(t('Cancelled.'),'취소했습니다.');language('en');assert.equal(t('Cancelled.'),'Cancelled.');
});
test('Hangul text is clipped by terminal columns, not UTF-16 length',()=>{
 assert.equal(clipColumns('가나다',4),'가나');assert.equal(clipColumns('A한B글',5),'A한B');assert.equal(clipColumns('hello',3),'hel');assert.equal(clipColumns('e\u0301x',1),'e\u0301');
});
