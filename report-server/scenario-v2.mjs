import {observeAssertions} from './assertions.mjs';
import {canonical} from './execution-comparison.mjs';
import {readLedger,assertLedger} from './scenario.mjs';
import {validateInputs} from './typed-inputs.mjs';

export function privateFields(state,fields){
  return Object.fromEntries(fields.map(k=>{
    const x=state?.[k];
    if(x===undefined)return [k,null];
    if(typeof x==='bigint')return [k,x.toString()];
    if(x===null||typeof x==='boolean'||typeof x==='string')return [k,x];
    throw Error('Unsupported private observation: '+k);
  }));
}
export function validateScenarioEvidence(s,l){
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const scalarMap=v=>obj(v)&&Object.keys(v).length>=1&&Object.keys(v).length<=16&&Object.entries(v).every(([k,x])=>/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&(x===null||typeof x==='boolean'||typeof x==='string'&&x.length<=4096));
  const pair=v=>obj(v)&&Object.keys(v).sort().join(',')==='after,before'&&scalarMap(v.before)&&scalarMap(v.after);
  if(!obj(s)||Object.keys(s).sort().join(',')!=='private,rollback'||!pair(s.private)||!pair(l))throw Error('Invalid scenario evidence');
  if(s.rollback!==null){
    const r=s.rollback;
    if(!obj(r)||Object.keys(r).sort().join(',')!=='attemptedLedger,attemptedPrivate,restored'||r.restored!==true||!scalarMap(r.attemptedLedger)||!scalarMap(r.attemptedPrivate))throw Error('Invalid rollback evidence');
    if(canonical(l.before)!==canonical(l.after)||canonical(s.private.before)!==canonical(s.private.after))throw Error('Rollback did not restore observations');
  }
}

/** PC WASM StateValue is immutable; isolate mutable private state before each call. */
export async function executeScenarioV2({m,rt,contract,ledger,ctx,decode,normalizeProofData,activate,privateState}){
  const steps=[],s=m.scenario,e=m.environment;
  for(const step of m.cases){
    activate(step);validateInputs(step);
    const savedState=ctx.currentQueryContext.state,savedPrivate=structuredClone(ctx.currentPrivateState);
    const before=readLedger(ledger,savedState,s.fields),privateBefore=privateFields(savedPrivate,s.privateFields);
    const query=rt.queryLedgerState;
    let last=ctx,r,failure;
    // Observe the generated circuit's internal copied context, not its stale caller context.
    rt.queryLedgerState=(c,...args)=>{last=c;return query(c,...args);};
    try{r=await contract.impureCircuits[step.circuit](ctx,...step.args.map(decode));}
    catch(error){failure=error;}
    finally{rt.queryLedgerState=query;}
    if(failure){
      const match=/^failed assert: (NIGHTPORT_[A-Z0-9_]{1,80})$/.exec(failure.message??'');
      if(failure.name!=='CompactError'||!match||step.expect.outcome!=='reject'||step.expect.code!==match[1])throw failure;
      const attemptedLedger=readLedger(ledger,last.currentQueryContext.state,s.fields);
      const attemptedPrivate=privateFields(privateState()??last.currentPrivateState,s.privateFields);
      ctx=rt.createCircuitContext(e.contractAddress,e.coinPublicKeyHex,savedState,structuredClone(savedPrivate));
      const after=readLedger(ledger,ctx.currentQueryContext.state,s.fields);
      const privateAfter=privateFields(ctx.currentPrivateState,s.privateFields);
      assertLedger(after,step.ledgerAfter);assertLedger(privateAfter,step.privateAfter);
      const scenarioState={private:{before:privateBefore,after:privateAfter},rollback:{restored:true,attemptedLedger,attemptedPrivate}};
      validateScenarioEvidence(scenarioState,{before,after});
      steps.push({schema:1,runtime:'0.16.0',outcome:'error',stage:'execute',errorCode:match[1],ledger:{before,after},scenarioState});
    }else{
      if(step.expect.outcome!=='prove')throw Error('Expected rejection was not observed: '+step.id);
      const after=readLedger(ledger,r.context.currentQueryContext.state,s.fields),privateAfter=privateFields(r.context.currentPrivateState,s.privateFields);
      assertLedger(after,step.ledgerAfter);assertLedger(privateAfter,step.privateAfter);
      steps.push({schema:1,runtime:'0.16.0',outcome:'success',...observeAssertions(step.expect,r,ledger,r.context.currentQueryContext.state),proofData:normalizeProofData(r.proofData),ledger:{before,after},scenarioState:{private:{before:privateBefore,after:privateAfter},rollback:null}});
      ctx=rt.createCircuitContext(e.contractAddress,e.coinPublicKeyHex,r.context.currentQueryContext.state,r.context.currentPrivateState);
    }
  }
  return {schema:1,mode:'sequential-v2',steps};
}
