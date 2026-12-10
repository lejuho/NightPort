// Reproducible onboarding exercise for the existing initialized-counter fixture only.
import fs from 'node:fs/promises';
import path from 'node:path';
import {initTests,packProject,inspectManaged} from './project-cli.mjs';
import {doctor} from './doctor.mjs';
const [managed,output]=process.argv.slice(2);
if(!managed||!output)throw Error('Usage: node demo-adapter-init.mjs <initialized-counter managed> <new-project-directory>');
const root=path.resolve(output);await fs.mkdir(root); // Never overwrite a project.
const opt={managed,name:'initialized-counter',tests:path.join(root,'mobile.json'),'witness-module':path.join(root,'witnesses.mjs'),out:path.join(root,'bundle')};
await initTests(opt);
const initial=await doctor(opt,{inspectManaged,packProject});
if(initial.status!=='BLOCKED')throw Error('Unfinished draft unexpectedly passed');
console.log('PASS unfinished draft blocked');
const original=await fs.readFile(opt['witness-module'],'utf8');
const stub="throw Error('NIGHTPORT_WITNESS_NOT_IMPLEMENTED: nextCounter');";
if(original.split(stub).length!==2)throw Error('This exercise requires the initialized-counter fixture');
const body=`const privateState = context.privateState;
    if (privateState.ready !== true || !(privateState.salt instanceof Uint8Array) ||
        privateState.salt.length !== 4 || privateState.salt[0] !== 0 || privateState.salt[3] !== 255)
      throw Error('Typed initial private state was not preserved');
    const next = BigInt(privateState.privateCounter) + arg0;
    if (next > 255n) throw Error('Private counter overflow');
    return [{...privateState, privateCounter: next.toString()}, next];`;
await fs.writeFile(opt['witness-module'],original.replace(stub,body));
const config=JSON.parse(await fs.readFile(new URL('./examples/initialization/sequential.tests.json',import.meta.url),'utf8'));
config.witnessModule='./witnesses.mjs';await fs.writeFile(opt.tests,JSON.stringify(config,null,2)+'\n');
const ready=await doctor(opt,{inspectManaged,packProject});
if(ready.status!=='READY_FOR_DEVICE_TEST')throw Error(JSON.stringify(ready));
console.log('PASS implemented adapter and test settings passed static checks');
console.log(JSON.stringify(await packProject(opt),null,2));
console.log('Mobile execution and proof verification NOT RUN. Run the printed manifest with nightport run.');
