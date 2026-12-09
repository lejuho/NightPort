import {canonical} from './execution-comparison.mjs';
const name=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(s)&&!['__proto__','prototype','constructor'].includes(s);
export function validateScenario(m) {
  if(m.scenario===undefined){if(m.cases.some(c=>c.ledgerAfter!==undefined))throw Error('ledgerAfter requires scenario');return;}
  const s=m.scenario;
  if(!['sequential-v1','sequential-v2'].includes(s.mode)||Object.keys(s).sort().join(',')!==(s.mode==='sequential-v2'?'fields,mode,privateFields':'fields,mode')||!Array.isArray(s.fields)||s.fields.length<1||s.fields.length>16||!s.fields.every(name)||new Set(s.fields).size!==s.fields.length)throw Error('Invalid scenario');
  if(s.mode==='sequential-v2'&&(!Array.isArray(s.privateFields)||s.privateFields.length<1||s.privateFields.length>16||!s.privateFields.every(name)||new Set(s.privateFields).size!==s.privateFields.length))throw Error('Invalid privateFields');
  if(m.executionComparison?.mode!=='proof-data-v1')throw Error('Scenario requires execution comparison');
  for(const c of m.cases){
    if(s.mode==='sequential-v1'&&c.expect.outcome!=='prove')throw Error('Scenario v1 only supports successful steps; unexpected failure stops execution');
    if(s.mode==='sequential-v2'&&(!c.privateAfter||Object.keys(c.privateAfter).sort().join(',')!==[...s.privateFields].sort().join(',')||Object.values(c.privateAfter).some(v=>v!==null&&typeof v!=='boolean'&&!(typeof v==='string'&&v.length<=4096))))throw Error('Each v2 step needs privateAfter');
    if(Object.keys(c.witnesses).includes('__nightport_capture'))throw Error('Reserved scenario witness');
    if(!c.ledgerAfter||Object.keys(c.ledgerAfter).sort().join(',')!==[...s.fields].sort().join(',')||Object.values(c.ledgerAfter).some(v=>typeof v!=='boolean'&&!(typeof v==='string'&&v.length<=4096)))throw Error('Each step needs ledgerAfter for all scenario fields');
  }
}
export function readLedger(ledger,state,fields){
  const view=ledger(state),out={};
  for(const k of fields){const v=view[k];if(typeof v==='bigint')out[k]=v.toString();else if(typeof v==='boolean'||typeof v==='string')out[k]=v;else throw Error('Unsupported ledger field: '+k);}
  return out;
}
export function assertLedger(actual,wanted){if(canonical(actual)!==canonical(wanted))throw Error('SCENARIO_LEDGER_MISMATCH: '+canonical(actual)+' != '+canonical(wanted));}
