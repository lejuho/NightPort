import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {validateManifest} from '../report-server/manifest-validation.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const digest=b=>createHash('sha256').update(b).digest('hex');

export async function packExample(source,destination) {
  const bundle=await fs.realpath(source), out=path.resolve(destination);
  const m=JSON.parse(await fs.readFile(path.join(bundle,'manifest.json'),'utf8'));
  validateManifest(m);
  const config=JSON.parse(await fs.readFile(path.join(root,'external/bboard-onboarding/mobile.tests.json'),'utf8'));
  assert.equal(m.contract.name,config.name);
  for(const key of ['cases','scenario','assertionErrors'])assert.deepEqual(m[key],config[key]);
  assert.deepEqual(m.contract.circuits.map(c=>c.name),['post','takeDown']);
  const files=['manifest.json',m.contract.js,...m.contract.circuits.flatMap(c=>[c.prover,c.verifier,c.zkir])];
  assert.equal(new Set(files).size,8);
  const entries=[];
  for(const name of files) {
    assert.ok(typeof name==='string'&&/^[a-zA-Z0-9_./-]+$/.test(name)&&!name.split('/').includes('..')&&!path.isAbsolute(name),'Unsafe artifact path');
    const actual=await fs.realpath(path.join(bundle,name));
    assert.ok(actual.startsWith(bundle+path.sep),'Artifact escapes bundle');
    const data=await fs.readFile(actual);
    if(name.endsWith('.js')||name.endsWith('.json'))assert.ok(!/\/home\/|\/mnt\/[a-z]\/|[A-Z]:[\\/]|sessionToken|authtoken|BEGIN .*PRIVATE KEY/.test(data.toString()),'Private path/token marker in artifact');
    entries.push({name:'bundle/'+name,data});
  }
  for(const [from,to] of [
    ['external/bboard/LICENSE','BBOARD-LICENSE'],['external/bboard/UPSTREAM.json','UPSTREAM.json'],
    ['LICENSE','LICENSE'],['UPSTREAM-LICENSE','UPSTREAM-LICENSE'],
    ['external/bboard/contract/src/bboard.compact','source/bboard.compact'],
    ['external/bboard-onboarding/mobile.tests.json','source/mobile.tests.json'],
    ['external/bboard-onboarding/witnesses.mjs','source/witnesses.mjs'],
    ['scripts/check-bboard-onboarding.mjs','check-report.mjs'],
    ['report-server/check-bboard-external.mjs','check-bboard-external.mjs'],
    ['FIRST-PASS.md','README.md'],['FIRST-PASS.ko.md','README.ko.md']
  ])entries.push({name:to,data:Buffer.from((await fs.readFile(path.join(root,from),'utf8'))
    .replace('../report-server/check-bboard-external.mjs','./check-bboard-external.mjs')
    .replaceAll('(FIRST-PASS.md)','(README.md)').replaceAll('(FIRST-PASS.ko.md)','(README.ko.md)'))});
  const provenance={schema:1,name:'nightport-bboard-example',compatibility:m.compatibility,cli:'0.6.1-rc.3',apk:'0.6.1-rc.2',verifier:'0.6.1-rc.2',
    note:'Precompiled public test fixture. Packaging does not certify a new device run or a reproducible compiler build. Witness keys are public dummy values 0x42 and 0x99.',
    files:entries.map(e=>({path:e.name,bytes:e.data.length,sha256:digest(e.data)}))};
  entries.push({name:'PROVENANCE.json',data:Buffer.from(JSON.stringify(provenance,null,2)+'\n')});
  await fs.mkdir(out); // Refuse replacement, including an existing empty directory.
  const stage=path.join(out,'nightport-bboard-example');
  for(const e of entries){const dest=path.join(stage,e.name);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,e.data,{flag:'wx'});}
  await fs.writeFile(path.join(stage,'SHA256SUMS'),entries.map(e=>`${digest(e.data)}  ${e.name}\n`).join(''),{flag:'wx'});
  const archive='nightport-bboard-example-0.6.1-rc.2.tar.gz';
  const r=spawnSync('tar',['-czf',path.join(out,archive),'-C',out,'nightport-bboard-example'],{encoding:'utf8'});
  if(r.status!==0)throw Error(r.error?.message||r.stderr||'tar failed');
  await fs.writeFile(path.join(out,archive+'.sha256'),`${digest(await fs.readFile(path.join(out,archive)))}  ${archive}\n`,{flag:'wx'});
  return path.join(out,archive);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try{if(process.argv.length!==4)throw Error('Usage: node scripts/pack-bboard-example.mjs <validated-bundle-directory> <new-output-directory>');console.log(await packExample(...process.argv.slice(2)));}
  catch(e){console.error(e.message);process.exitCode=1;}
}
