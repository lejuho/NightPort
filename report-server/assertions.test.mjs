import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {collectAssertions} from './assertion-values.mjs';
import {validateAssertions,evaluateAssertions} from './assertions.mjs';
import {compareExecution} from './execution-comparison.mjs';
const expected={outcome:'prove',result:{kind:'string',value:'Hello 안녕 🌙'},ledger:{'message.is_some':{kind:'boolean',value:true},owner:{kind:'bytes',hex:'0001feff'},sequence:{kind:'uint',value:'18446744073709551615'}}};
const values={message:{is_some:true},owner:new Uint8Array([0,1,254,255]),sequence:18446744073709551615n};
const obs=collectAssertions(expected,'Hello 안녕 🌙',values);
const proofData={input:{},output:{},public_transcript:[],private_transcript_outputs:[]};
const execution={outcome:'success',proofData,assertionObservations:obs};
test('PC and bundled JS preserve bytes, precision, nested properties and Unicode',()=>{
 const ctx=vm.createContext({expected});
 vm.runInContext(fs.readFileSync(new URL('../app/src/main/assets/nightport/assertion-values.js',import.meta.url),'utf8'),ctx);
 const actual=vm.runInContext(`__nightportCollectAssertions(expected,'Hello 안녕 🌙',{message:{is_some:true},owner:new Uint8Array([0,1,254,255]),sequence:18446744073709551615n})`,ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(actual)),obs);
 validateAssertions(expected);
 assert.equal(evaluateAssertions(expected,execution,execution,compareExecution(execution,execution)).status,'PASS');
});
test('matching PC/device values still fail a wrong expected value',()=>{
 const wrong=structuredClone(expected);wrong.ledger.sequence.value='2';
 const r=evaluateAssertions(wrong,execution,execution,{status:'MATCH'});
 assert.equal(r.status,'FAIL');assert.equal(r.checks.at(-1).path,'ledger.sequence');
});
test('missing observations, modified device data and missing comparison fail closed',()=>{
 const missing={outcome:'success',proofData};
 assert.equal(compareExecution(execution,missing).status,'MISMATCH');
 assert.equal(evaluateAssertions(expected,execution,missing,{status:'MATCH'}).status,'FAIL');
 assert.equal(evaluateAssertions(expected,execution,execution,{status:'NOT_CHECKED'}).status,'FAIL');
 const changed=structuredClone(execution);changed.assertionObservations.ledger.owner.hex='01';
 assert.equal(compareExecution(execution,changed).status,'MISMATCH');
});
test('missing ledger path is an error, not null or an empty value',()=>{
 assert.deepEqual(collectAssertions({ledger:{'missing.value':{kind:'null'}}},[],{}).ledger['missing.value'],{error:'MISSING_PATH'});
});
test('typed arrays, structures, enum ordinals and empty return are distinguished',()=>{
 assert.deepEqual(collectAssertions({result:{}},[true,3n,new Uint8Array([0]),{state:1}],{}).result,
 {kind:'array',items:[{kind:'boolean',value:true},{kind:'uint',value:'3'},{kind:'bytes',hex:'00'},{kind:'struct',fields:{state:{kind:'enum',value:1}}}]});
 assert.deepEqual(collectAssertions({result:{}},[],{}).result,{kind:'array',items:[]});
});
test('unsafe, ambiguous, excessive and rejection assertions are rejected',()=>{
 for(const value of [{kind:'uint',value:1},{kind:'uint',value:'01'},{kind:'bytes',hex:'FF'},{kind:'enum',value:-1},{kind:'string',value:'x',extra:true},{kind:'array',items:Array(65).fill({kind:'null'})}])assert.throws(()=>validateAssertions({outcome:'prove',result:value}));
 for(const key of ['__proto__.x','constructor','x.prototype','x..y'])assert.throws(()=>validateAssertions({outcome:'prove',ledger:{[key]:{kind:'null'}}}));
 assert.throws(()=>validateAssertions({...expected,outcome:'reject'}));
 assert.equal(evaluateAssertions({outcome:'prove'},null,null,null).status,'NOT_REQUESTED');
});
test('Android wrapper captures selected result without changing execution output',()=>{
 const kotlin=fs.readFileSync(new URL('../app/src/main/java/com/kuiralabs/starter/counter/NightPortAssertions.kt',import.meta.url),'utf8');
 const wrapper=kotlin.split('"""')[1].replaceAll('$selected',JSON.stringify('post')).replaceAll('$expect',JSON.stringify(expected));
 const ctx=vm.createContext({expected,values});
 vm.runInContext(`var Contract=class{constructor(w){this.impureCircuits={post:()=>({result:'Hello 안녕 🌙',context:{currentQueryContext:{state:values}},proofData:{unchanged:true}})}}};function ledger(s){return s;}`,ctx);
 vm.runInContext(fs.readFileSync(new URL('../app/src/main/assets/nightport/assertion-values.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(wrapper,ctx);
 vm.runInContext(`var captured;var r=new Contract({__nightport_assertions:x=>{captured=x.privateState}}).impureCircuits.post({});`,ctx);
 assert.equal(ctx.r.proofData.unchanged,true);assert.equal(ctx.captured.result.value,expected.result.value);
});
