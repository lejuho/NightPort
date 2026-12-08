import test from 'node:test';
import assert from 'node:assert/strict';
import {applyWitness,validateWitness} from './witness-policy.mjs';
import {validateInputs} from './typed-inputs.mjs';
const spec={kind:'counter-uint8',field:'privateCounter'};
test('private witness increments the supplied state, preserving unrelated fields',()=>{
 let state={keep:'unchanged'};
 for(const expected of [1n,2n,3n]){const old=state;const [next,value]=applyWitness(spec,state);assert.equal(value,expected);assert.notEqual(next,old);assert.equal(next.keep,'unchanged');state=next;}
 assert.equal(state.privateCounter,'3');
});
test('resetting private state cannot satisfy second-step expectation',()=>{
 const [next,first]=applyWitness(spec,{});assert.equal(first,1n);
 assert.equal(applyWitness(spec,next)[1],2n);
 assert.notEqual(applyWitness(spec,{})[1],2n);
});
test('counter boundary, malformed values and unsafe fields fail closed',()=>{
 assert.equal(applyWitness(spec,{privateCounter:'254'})[1],255n);
 for(const value of ['255','256','01',1,null])assert.throws(()=>applyWitness(spec,{privateCounter:value}));
 for(const field of ['__proto__','constructor','prototype','__nightport_capture','a.b',''])assert.throws(()=>validateWitness({...spec,field}));
 assert.throws(()=>validateWitness({...spec,extra:1}));
 validateInputs({args:[],witnesses:{nextCounter:spec}});
});
test('fixed witness remains backward compatible',()=>{
 const state={keep:'x'};const [next,value]=applyWitness({kind:'uint8',value:'42'},state);
 assert.equal(next,state);assert.equal(value,42n);
});
