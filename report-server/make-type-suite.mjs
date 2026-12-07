import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { validateManifest } from './manifest-validation.mjs';
import { sha } from './server.mjs';
const sequence=['normal','bad-boolean','bad-bytes','bad-array','bad-struct','normal'];
const output=path.resolve('../nightport-fixture-types-suite');
let suite, artifacts;
for(let i=0;i<sequence.length;i++) {
  const root=path.resolve(`../nightport-fixture-types-${sequence[i]}`);
  const m=JSON.parse((await readFile(path.join(root,'manifest.json'),'utf8')).replace(/^\uFEFF/,''));
  validateManifest(m);
  if(m.cases.length!==1)throw Error('원본은 단일 케이스여야 합니다.');
  if(!suite) {
    suite={...m,cases:[]};
    const c=m.contract.circuits[0];
    artifacts=new Map();
    for(const p of [m.contract.js,c.prover,c.verifier,c.zkir]) {
      if(typeof p!=='string'||/[\\:]/.test(p)||p.split('/').some(v=>!v||v==='.'||v==='..'))throw Error('잘못된 경로');
      artifacts.set(p,sha(await readFile(path.join(root,p))));
      const dest=path.join(output,p);await mkdir(path.dirname(dest),{recursive:true});await copyFile(path.join(root,p),dest);
    }
  } else {
    for(const field of ['compatibility','contract'])if(JSON.stringify(m[field])!==JSON.stringify(suite[field]))throw Error(`${field} 불일치`);
    // All suite cases use the first fixture's clock. Packing separate files may cross a second boundary.
    if(JSON.stringify({...m.environment,blockTimeSecs:suite.environment.blockTimeSecs})!==JSON.stringify(suite.environment))throw Error('초기 환경 불일치');
    for(const [p,hash] of artifacts)if(sha(await readFile(path.join(root,p)))!==hash)throw Error('서로 다른 산출물');
  }
  suite.cases.push({...m.cases[0],id:i===5?'normal-after':m.cases[0].id});
}
validateManifest(suite);
await writeFile(path.join(output,'manifest.json'),JSON.stringify(suite,null,2));
console.log(`생성: ${output}/manifest.json / ${suite.cases.length} cases`);
