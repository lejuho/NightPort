import fs from 'node:fs/promises';
import {makeMembershipVectors} from './membership-vectors.mjs';
if(!process.argv[2])throw Error('Usage: node make-membership-tests.mjs <new tests.json>');
await fs.writeFile(process.argv[2],JSON.stringify(makeMembershipVectors(),null,2),{flag:'wx',mode:0o600});
console.log('Prepared 6 independent membership cases from real PC Merkle paths.');
