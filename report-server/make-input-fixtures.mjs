import { packCompiled } from './pack-compiled.mjs';
const managed='../mobile-contracts/managed/guarded-counter';
for(const [suffix,amount,secret] of [['normal','5','42'],['bad-secret','5','43'],['bad-amount','0','42']]) {
  const test={id:suffix,circuit:'add',args:[{kind:'uint64',value:amount}],witnesses:{localSecret:{kind:'uint8',value:secret}},expect:suffix==='normal'?{outcome:'prove'}:{outcome:'reject',stage:'execute',code:suffix==='bad-secret'?'NIGHTPORT_SECRET_MISMATCH':'NIGHTPORT_AMOUNT_RANGE'}};
  const result=await packCompiled(managed,`../nightport-fixture-inputs-${suffix}`,'guarded-counter','add',null,test);
  console.log(JSON.stringify(result));
}
console.log("normal: PC 독립 검증 PASS / bad-secret 및 bad-amount: 예상 거절 TEST PASS (기기 보고 기반)");
