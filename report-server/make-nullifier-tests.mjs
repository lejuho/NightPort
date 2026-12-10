import fs from 'node:fs/promises';
import {makeNullifierTests} from './nullifier-vectors.mjs';
if(!process.argv[2])throw Error('Usage: node make-nullifier-tests.mjs <new-tests.json>');
await fs.writeFile(process.argv[2],JSON.stringify(makeNullifierTests(),null,2)+'\n',{flag:'wx'});
console.log('Prepared 9 cases: 6 successes; replay, forged-nullifier and wrong-secret rejections. Synthetic notes only.');
