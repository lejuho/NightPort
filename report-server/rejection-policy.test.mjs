import test from 'node:test';
import assert from 'node:assert/strict';
import {validateExpectation,evaluateObservation,normalizeObservation} from './rejection-policy.mjs';
const expected={outcome:'reject',stage:'execute',code:'NIGHTPORT_SECRET_MISMATCH'};
const error={outcome:'error',stage:'execute',errorType:'CircuitExecutionException',errorCode:'NIGHTPORT_SECRET_MISMATCH'};
test('exact expected rejection is a device-reported test pass, never verified proof',()=>{
 const r=evaluateObservation(expected,error);assert.equal(r.status,'PASS');assert.equal(r.independentlyVerified,false);assert.equal(r.trust,'device-reported');
});
test('wrong stage, code, exception type, unexpected success and normal-case error fail',()=>{
 for(const change of [{stage:'keys'},{errorCode:'NIGHTPORT_AMOUNT_RANGE'},{errorCode:null},{errorType:'ConnectException'},{outcome:'success',errorCode:null,errorType:null}]){
  const r=evaluateObservation(expected,{...error,...change});assert.equal(r.status,'FAIL');assert.equal(r.independentlyVerified,false);
 }
 assert.equal(evaluateObservation({outcome:'prove'},error).status,'FAIL');
});
test('invalid expectations and observations rejected',()=>{
 for(const e of [{outcome:'reject'},{...expected,stage:'prove'},{...expected,code:'SECRET'},{outcome:'any'}])assert.throws(()=>validateExpectation(e));
 assert.throws(()=>normalizeObservation({...error,errorCode:'NIGHTPORT_SECRET_MISMATCH extra'}));
 assert.throws(()=>normalizeObservation({...error,outcome:'success'}));
});
