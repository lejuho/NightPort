// Runtime adapter for pinned Kuira alpha05. Native state clones, never JSON trees.
globalThis.__nightportScenarioV2=function(Base,ledger,rt,settings,selected,previous,privateTree){
  function encode(v,d=0){
    if(d>32)throw Error('Private state nesting limit');
    if(typeof v==='bigint')return ['bigint',v.toString()];
    if(v instanceof Uint8Array)return ['bytes',Array.from(v)];
    if(Array.isArray(v))return ['array',v.map(x=>encode(x,d+1))];
    if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isSafeInteger(v))return ['scalar',v];
    if(v&&Object.getPrototypeOf(v)===Object.prototype)return ['object',Object.entries(v).map(([k,x])=>[k,encode(x,d+1)])];
    throw Error('Unsupported private state');
  }
  function decode(v){switch(v[0]){
    case 'bigint':return BigInt(v[1]);case 'bytes':return new Uint8Array(v[1]);case 'array':return v[1].map(decode);
    case 'scalar':return v[1];case 'object':return Object.fromEntries(v[1].map(([k,x])=>[k,decode(x)]));default:throw Error('Invalid private tree');
  }}
  function read(state){const view=ledger(state),o={};for(const k of settings.fields){const x=view[k];if(typeof x==='bigint')o[k]=x.toString();else if(typeof x==='boolean'||typeof x==='string')o[k]=x;else throw Error('Unsupported ledger field');}return o;}
  function priv(state){const o={};for(const k of settings.privateFields){const x=state[k];if(x===undefined)o[k]=null;else if(typeof x==='bigint')o[k]=x.toString();else if(x===null||typeof x==='boolean'||typeof x==='string')o[k]=x;else throw Error('Unsupported private observation');}return o;}
  function clone(h){const n=Number(globalThis.__native_stateClone(String(h)));if(!Number.isSafeInteger(n)||n<=0)throw Error('Native checkpoint clone failed');return n;}
  // The generated ledger accessor accepts ChargedState. Only the native handle is replaced.
  function atHandle(state,h){const copy=Object.assign(Object.create(Object.getPrototypeOf(state)),state);copy._rustHandle=h;return copy;}
  return class extends Base {
    constructor(w){
      super(w);
      const run=this.impureCircuits[selected];
      this.impureCircuits[selected]=(ctx,...args)=>{
        const saved=clone(ctx.currentQueryContext._rustHandle),tree=encode(ctx.currentPrivateState);
        const originalRuntime=__compactRuntime,originalWitnesses={};
        let last=ctx,lastPrivate=ctx.currentPrivateState;
        try{
          const before=read(atHandle(ctx.currentQueryContext.state,saved)),privateBefore=priv(decode(tree));
          for(const key of Object.keys(this.witnesses)){
            if(key.startsWith('__nightport_'))continue;
            const fn=this.witnesses[key];originalWitnesses[key]=fn;
            this.witnesses[key]=(...a)=>{const r=fn(...a);lastPrivate=r[0];return r;};
          }
          __compactRuntime={...originalRuntime,queryLedgerState(c,...a){last=c;return originalRuntime.queryLedgerState(c,...a);}};
          let r,failure;
          try{r=run(ctx,...args);}catch(e){failure=e;}
          __compactRuntime=originalRuntime;
          if(failure){
            // Unexpected failures are captured for diagnosis but never accepted/committed by PC.
            const attemptedLedger=read(last.currentQueryContext.state),attemptedPrivate=priv(lastPrivate);
            const restoredPrivate=decode(tree),after=read(atHandle(ctx.currentQueryContext.state,saved));
            w.__nightport_capture({privateState:{handle:saved,privateTree:tree,ledger:{before,after},
              scenarioState:{private:{before:privateBefore,after:priv(restoredPrivate)},rollback:{restored:true,attemptedLedger,attemptedPrivate}}}});
            throw failure;
          }
          const after=read(r.context.currentQueryContext.state);
          w.__nightport_capture({privateState:{handle:r.context.currentQueryContext._rustHandle,privateTree:encode(r.context.currentPrivateState),ledger:{before,after},
            scenarioState:{private:{before:privateBefore,after:priv(r.context.currentPrivateState)},rollback:null}}});
          return r;
        }finally{
          __compactRuntime=originalRuntime;
          for(const [k,fn] of Object.entries(originalWitnesses))this.witnesses[k]=fn;
          // Kotlin capture clones any retained handle before returning from the callback.
          globalThis.__native_stateFree(String(saved));
        }
      };
    }
    initialState(...args){
      const init=super.initialState(...args);
      if(previous!==null){
        const state=init.currentContractState,old=state._rustHandle;
        if(!old||!state._data)throw Error('Unsupported Kuira state layout');
        const next=clone(previous);state._rustHandle=next;state._data._rustHandle=next;
        globalThis.__native_stateFree(String(old));init.currentPrivateState=decode(privateTree);
      }
      return init;
    }
  };
};
