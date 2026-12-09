package com.kuiralabs.starter.counter

import com.midnight.kuira.core.compact.ContractRuntime
import com.midnight.kuira.core.compact.WitnessProvider
import com.midnight.kuira.core.compact.WitnessResult
import com.midnight.kuira.core.compact.WitnessKind
import org.json.JSONObject

/** Owns one retained native state. SDK-owned execution clones are never retained. */
class NightPortScenario : AutoCloseable {
    var completedSteps = 0
        private set
    private var handle: Long? = null
    private var pending: Long? = null
    private var privateTree = "[\"object\",[]]"
    private var pendingTree: String? = null
    var scenarioState: JSONObject? = null
        private set
    var ledger: JSONObject? = null
        private set
    fun begin() {
        pending?.let { ContractRuntime.stateFree(it) }; pending=null
        pendingTree=null; ledger=null; scenarioState=null
    }
    val capture = object : WitnessProvider {
        override fun provide(privateStateJson: Any?): WitnessResult {
            val data=JSONObject(privateStateJson as String)
            check(pending==null) { "Duplicate scenario state capture" }
            pending=ContractRuntime.stateClone(data.getLong("handle"))
            pendingTree=data.getJSONArray("privateTree").toString()
            ledger=data.getJSONObject("ledger")
            scenarioState=data.optJSONObject("scenarioState")
            return WitnessResult(null,byteArrayOf(0),WitnessKind.BYTES)
        }
    }
    fun commit() {
        val next=checkNotNull(pending) { "Missing scenario state" }
        handle?.let { ContractRuntime.stateFree(it) }
        completedSteps++
        handle=next; privateTree=checkNotNull(pendingTree); pending=null; pendingTree=null
    }
    override fun close() {
        pending?.let { ContractRuntime.stateFree(it) }; pending=null
        handle?.let { ContractRuntime.stateFree(it) }; handle=null
    }
    fun wrap(source: String,index: JSONObject): String {
        if(index.getJSONObject("scenario").getString("mode")=="sequential-v2") {
            val previous=handle?.toString() ?: "null"
            val settings=index.getJSONObject("scenario").toString()
            val selected=JSONObject.quote(index.getJSONArray("cases").getJSONObject(0).getString("circuit"))
            return source + "\n;Contract=globalThis.__nightportScenarioV2(Contract,ledger,__compactRuntime," +
                settings + "," + selected + "," + previous + "," + privateTree + ");"
        }
        val fields=index.getJSONObject("scenario").getJSONArray("fields").toString()
        val selected=JSONObject.quote(index.getJSONArray("cases").getJSONObject(0).getString("circuit"))
        val previous=handle?.toString() ?: "null"
        // Internal callback transports state only; it is not a contract witness or proof input.
        return source + "\n" + """
          ;(function(){
            const Base=Contract, fields=$fields;
            function encode(v,depth=0){
              if(depth>32)throw Error('Private state nesting limit');
              if(typeof v==='bigint')return ['bigint',v.toString()];
              if(v instanceof Uint8Array)return ['bytes',Array.from(v)];
              if(Array.isArray(v))return ['array',v.map(x=>encode(x,depth+1))];
              if(v===null||typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isSafeInteger(v)))return ['scalar',v];
              if(v&&Object.getPrototypeOf(v)===Object.prototype)return ['object',Object.entries(v).map(([k,x])=>[k,encode(x,depth+1)])];
              throw Error('Unsupported private state value');
            }
            function decode(v){
              switch(v[0]){
                case 'bigint':return BigInt(v[1]);case 'bytes':return new Uint8Array(v[1]);
                case 'array':return v[1].map(decode);case 'scalar':return v[1];
                case 'object':return Object.fromEntries(v[1].map(([k,x])=>[k,decode(x)]));
                default:throw Error('Invalid private state');
              }
            }
            function read(state){
              const view=ledger(state),out={};
              for(const k of fields){const v=view[k];if(typeof v==='bigint')out[k]=v.toString();
                else if(typeof v==='boolean'||typeof v==='string')out[k]=v;else throw Error('Unsupported ledger field: '+k);}
              return out;
            }
            Contract=class extends Base {
              constructor(w){
                super(w);
                const run=this.impureCircuits[$selected];
                this.impureCircuits[$selected]=(ctx,...args)=>{
                  const before=read(ctx.currentQueryContext.state);
                  const r=run(ctx,...args);
                  const after=read(r.context.currentQueryContext.state);
                  w.__nightport_capture({privateState:{handle:r.context.currentQueryContext._rustHandle,
                    privateTree:encode(r.context.currentPrivateState),ledger:{before,after}}});
                  return r;
                };
              }
              initialState(...args){
                const init=super.initialState(...args);
                if($previous!==null){
                  const state=init.currentContractState;
                  if(!state._rustHandle)throw Error('Unsupported Kuira state layout');
                  const oldHandle=state._rustHandle;
                  const nextHandle=Number(globalThis.__native_stateClone(String($previous)));
                  if(!Number.isSafeInteger(nextHandle)||nextHandle<=0)throw Error('Failed to clone scenario state');
                  state._rustHandle=nextHandle;
                  if(state._data)state._data._rustHandle=nextHandle;
                  globalThis.__native_stateFree(String(oldHandle));
                  init.currentPrivateState=decode($privateTree);
                }
                return init;
              }
            };
          })();
        """.trimIndent()
    }
}
