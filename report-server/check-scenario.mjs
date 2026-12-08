import fs from 'node:fs/promises';
import path from 'node:path';
import {canonical} from './execution-comparison.mjs';
try {
  let file=process.argv[2];
  if(!file){
    const root=path.resolve('reports/verified'),found=[];
    for(const e of await fs.readdir(root,{withFileTypes:true}))if(e.isDirectory()){
      const p=path.join(root,e.name,'summary.json');
      try{const s=JSON.parse(await fs.readFile(p,'utf8'));if(s.contract==='scenario-counter'&&s.scenario?.mode==='sequential-v1')found.push({p,time:(await fs.stat(p)).mtimeMs});}catch(e){if(e.code!=='ENOENT')throw e;}
    }
    found.sort((a,b)=>b.time-a.time);file=found[0]?.p;
    if(!file)throw Error('No scenario-counter report found');
  }
  const s=JSON.parse(await fs.readFile(file,'utf8'));
  if(s.contract!=='scenario-counter'||s.scenario?.mode!=='sequential-v1'||s.status!=='PASS'||s.cases.length!==3)throw Error('Expected completed three-step scenario-counter suite');
  const expected=[['increment','0','1'],['add','1','6'],['increment','6','7']];
  const rows=s.cases.map((c,i)=>{
    const [circuit,before,after]=expected[i];
    if(c.status!=='PASS'||c.independentlyVerified!==true||c.executionComparison!=='MATCH'||c.circuitId!==circuit||canonical(c.ledger)!==canonical({before:{round:before},after:{round:after}}))throw Error('Scenario step mismatch: '+c.caseId);
    return {case:c.caseId,circuit,before,after,proof:'VERIFIED',comparison:'MATCH'};
  });
  console.log(file);console.table(rows);
  console.log('PASS: 0 -> 1 -> 6 -> 7; 3 proofs verified; 3 execution/state comparisons matched. No on-chain submission.');
}catch(e){console.error(e.message);process.exitCode=1;}
