import {validateWitness} from './witness-policy.mjs';
const safeName = n => /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(n) && !['__proto__','constructor','prototype'].includes(n);
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function check(ok, message) { if (!ok) throw new Error(message); }
function shape(x, keys) {
  check(object(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k)), '입력 필드가 스키마와 다릅니다.');
}
export function decimal(value, bits) {
  check(typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value) && value.length <= 20 && BigInt(value) < (1n << BigInt(bits)), `Uint<${bits}> 범위의 10진 문자열이 필요합니다.`);
  return value;
}
function expression(x, depth, budget) {
  check(depth <= 8 && ++budget.nodes <= 256 && object(x), '입력 깊이/노드 제한 초과 또는 잘못된 객체');
  switch(x.kind) {
    case 'string': {
      shape(x,['kind','value']);
      check(typeof x.value === 'string','String value required');
      // Reject lone UTF-16 surrogates before UTF-8 encoding on either platform.
      for(let i=0;i<x.value.length;i++) {
        const n=x.value.charCodeAt(i);
        if(n>=0xd800&&n<=0xdbff) {
          const next=x.value.charCodeAt(++i);
          check(next>=0xdc00&&next<=0xdfff,'Invalid Unicode surrogate');
        } else check(n<0xdc00||n>0xdfff,'Invalid Unicode surrogate');
      }
      check(Buffer.byteLength(x.value,'utf8')<=4096,'String exceeds 4096 UTF-8 bytes');
      return JSON.stringify(x.value).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
    }
    case 'field': {
      shape(x,['kind','value']);
      check(typeof x.value === 'string' && /^(0|[1-9][0-9]*)$/.test(x.value) && x.value.length <= 77 && BigInt(x.value) <= 52435875175126190479447740508185965837690552500527637822603658699938581184512n,'Field must be a canonical decimal string within runtime 0.16.0 bounds');
      return x.value+'n';
    }
    case 'uint64': shape(x,['kind','value']); return decimal(x.value,64)+'n';
    case 'boolean': shape(x,['kind','value']); check(typeof x.value === 'boolean','Boolean 값 필요'); return String(x.value);
    case 'bytes': {
      shape(x,['kind','hex']); check(typeof x.hex === 'string' && /^(?:[0-9a-fA-F]{2})*$/.test(x.hex) && x.hex.length <= 8192,'Bytes는 최대 4096바이트의 짝수 hex');
      return 'new Uint8Array(['+Array.from(Buffer.from(x.hex,'hex')).join(',')+'])';
    }
    case 'array':
      shape(x,['kind','items']); check(Array.isArray(x.items) && x.items.length <= 64,'배열 최대 64개');
      return '['+x.items.map(v=>expression(v,depth+1,budget)).join(',')+']';
    case 'struct': {
      shape(x,['kind','fields']); check(object(x.fields) && Object.keys(x.fields).length <= 32,'구조체 최대 32필드');
      return '({'+Object.keys(x.fields).sort().map(k=>{ check(safeName(k),'잘못된 구조체 필드명'); return JSON.stringify(k)+':'+expression(x.fields[k],depth+1,budget); }).join(',')+'})';
    }
    default: throw new Error('지원하지 않는 인자 kind');
  }
}
export function argumentExpressions(test) {
  check(Array.isArray(test.args) && test.args.length <= 16,'인자 최대 16개');
  const budget={nodes:0};
  const result=test.args.map(a=>expression(a,0,budget));
  check(object(test.witnesses) && Object.keys(test.witnesses).length <= 16,'witness 객체 최대 16개');
  for (const [name,w] of Object.entries(test.witnesses)) {
    check(safeName(name) && name!=='__nightport_crypto','잘못된 witness 이름'); validateWitness(w);
  }
  return result;
}
export function validateInputs(test) { argumentExpressions(test); }
