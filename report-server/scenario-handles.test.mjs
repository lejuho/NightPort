import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const kotlin=fs.readFileSync(new URL('../app/src/main/java/com/kuiralabs/starter/counter/NightPortScenario.kt',import.meta.url),'utf8');
const template=kotlin.split('"""')[1];

function exercise(body) {
  const pool=new Map();let id=1,previous=null,tree='["object",[]]',captured;
  const history=[];
  for(const [circuit,amount] of [['increment',1],['add',5],['increment',1]]) {
    const allocate=value=>{const h=id++;pool.set(h,value);return h;};
    const source=`class Contract {
      constructor(w){this.impureCircuits={${circuit}:ctx=>{
        const state=pool.get(ctx.currentQueryContext.state._rustHandle);
        if(!state)throw Error('invalid state handle');
        state.round+=BigInt(${amount});
        ctx.currentPrivateState.count=(ctx.currentPrivateState.count||0n)+1n;
        return {context:ctx};
      }};}
      initialState(){const h=allocate({round:0n});return {
        currentContractState:{_rustHandle:h,_data:{_rustHandle:h}},currentPrivateState:{}};}
    }
    function ledger(state){const value=pool.get(state._rustHandle);if(!value)throw Error('invalid state handle');return value;}`;
    const wrapper=body.replaceAll('$fields','["round"]').replaceAll('$selected',JSON.stringify(circuit))
      .replaceAll('$previous',previous===null?'null':String(previous)).replaceAll('$privateTree',tree);
    const context=vm.createContext({pool,allocate,
      __native_stateFree:h=>pool.delete(Number(h)),
      __native_stateClone:h=>{const state=pool.get(Number(h));if(!state)throw Error('invalid state handle');return allocate({...state});},
      capture:x=>{captured=x.privateState;}
    });
    new vm.Script(source+wrapper+`;const c=new Contract({__nightport_capture:capture});const init=c.initialState();
      // Runtime reads ContractState.data, not the outer handle.
      const state=init.currentContractState._data;
      c.impureCircuits[${JSON.stringify(circuit)}]({currentQueryContext:{state,_rustHandle:state._rustHandle},currentPrivateState:init.currentPrivateState});`).runInContext(context);
    history.push(JSON.parse(JSON.stringify(captured.ledger)));
    const retained=allocate({...pool.get(captured.handle)});
    pool.delete(captured.handle); // SDK releases its execution handle after assembly.
    if(previous!==null)pool.delete(previous);
    previous=retained;tree=JSON.stringify(captured.privateTree);
  }
  pool.delete(previous);
  return {history,tree,poolSize:pool.size};
}

test('nested Kuira state handles survive three calls and carry private bigint state',()=>{
  const r=exercise(template);
  assert.deepEqual(r.history,[{before:{round:'0'},after:{round:'1'}},{before:{round:'1'},after:{round:'6'}},{before:{round:'6'},after:{round:'7'}}]);
  assert.equal(r.tree,'["object",[["count",["bigint","3"]]]]');
  assert.equal(r.poolSize,0);
});

test('regression control reproduces invalid handle without nested propagation',()=>{
  assert.ok(template.includes('if(state._data)state._data._rustHandle=nextHandle;'));
  assert.throws(()=>exercise(template.replace('if(state._data)state._data._rustHandle=nextHandle;','')),/invalid state handle/);
});
