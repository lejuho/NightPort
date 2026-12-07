import { packCompiled } from './pack-compiled.mjs';
const u = value => ({kind:'uint64',value:String(value)});
const b = value => ({kind:'boolean',value});
const bytes = hex => ({kind:'bytes',hex});
const array = items => ({kind:'array',items});
const normal = [b(true),bytes('0001feff'),array([u(5),u(7)]),
  {kind:'struct',fields:{enabled:b(true),tag:bytes('0001feff'),values:array([u(5),u(7)])}}];
for (const [id,code] of [['normal',null],['bad-boolean','NIGHTPORT_BOOLEAN'],['bad-bytes','NIGHTPORT_BYTES'],['bad-array','NIGHTPORT_ARRAY'],['bad-struct','NIGHTPORT_STRUCT']]) {
  const args=structuredClone(normal);
  if(id==='bad-boolean') args[0].value=false;
  if(id==='bad-bytes') args[1].hex='11223344';
  if(id==='bad-array') args[2].items[1].value='8';
  if(id==='bad-struct') args[3].fields.enabled.value=false;
  const test={id,circuit:'checkInputs',args,witnesses:{localSecret:{kind:'uint8',value:'42'}},
    expect:code?{outcome:'reject',stage:'execute',code}:{outcome:'prove'}};
  console.log(await packCompiled('../mobile-contracts/managed/typed-counter',`../nightport-fixture-types-${id}`,'typed-counter','checkInputs',null,test));
}
