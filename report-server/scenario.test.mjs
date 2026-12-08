import test from 'node:test';
import assert from 'node:assert/strict';
import {validateScenario,readLedger,assertLedger} from './scenario.mjs';
import {compareExecution} from './execution-comparison.mjs';
const manifest=()=>({scenario:{mode:'sequential-v1',fields:['round']},executionComparison:{mode:'proof-data-v1'},cases:[{expect:{outcome:'prove'},witnesses:{},ledgerAfter:{round:'1'}}]});
test('scenario requires named fields, comparison, and exact expectations',()=>{
 validateScenario(manifest());
 for(const mutate of [m=>m.scenario.fields.push('round'),m=>m.scenario.fields=['__proto__'],m=>delete m.executionComparison,m=>m.cases[0].ledgerAfter={other:'1'},m=>m.cases[0].expect.outcome='reject',m=>m.cases[0].witnesses.__nightport_capture={}]){const m=manifest();mutate(m);assert.throws(()=>validateScenario(m));}
});
test('ledger assertions preserve bigint precision and reject unsupported values',()=>{
 const actual=readLedger(s=>s,{round:9007199254740993n},['round']);assertLedger(actual,{round:'9007199254740993'});
 assert.throws(()=>assertLedger(actual,{round:'1'}),/SCENARIO_LEDGER_MISMATCH/);
 assert.throws(()=>readLedger(s=>s,{round:[]},['round']));
});
test('valid proof-data cannot conceal reset, tampered or absent scenario state',()=>{
 const p={input:[],output:[],public_transcript:[],private_transcript_outputs:[]};
 const r={outcome:'success',proofData:p,ledger:{before:{round:'1'},after:{round:'6'}}};
 assert.equal(compareExecution(r,r).status,'MATCH');
 for(const ledger of [undefined,{before:{round:'0'},after:{round:'5'}},{before:{round:'1'},after:{round:'7'}}])assert.equal(compareExecution(r,{outcome:'success',proofData:p,ledger}).status,'MISMATCH');
});
