import test from 'node:test';
import assert from 'node:assert/strict';
import {metadataStatus,historyError,performanceCli} from './performance.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
test('no successful samples never imply present metadata',()=>{
 assert.equal(metadataStatus([]),'NO_SAMPLES');
 assert.equal(metadataStatus([{sampleEligible:false,environmentKey:'known'}]),'NO_SAMPLES');
 assert.equal(metadataStatus([{sampleEligible:true,environmentKey:null}]),'MISSING');
 assert.equal(metadataStatus([{sampleEligible:true,environmentKey:'known'},{sampleEligible:false}]),'PRESENT');
 assert.equal(metadataStatus([{sampleEligible:true,environmentKey:'known'},{sampleEligible:true}]),'MISSING');
});
test('missing files, malformed JSON and permission failures remain distinct',()=>{
 assert.equal(historyError('id',Object.assign(Error('missing'),{code:'ENOENT'})).status,'INCOMPLETE_REPORT');
 assert.equal(historyError('id',new SyntaxError('bad JSON')).status,'INVALID_REPORT');
 const e=historyError('id',Object.assign(Error('Permission denied /private/path'),{code:'EACCES'}));
 assert.equal(e.status,'READ_ERROR');assert.equal(e.error,'Permission denied /private/path');assert.ok(!e.detail.includes('/private/path'));
});
test('history JSON retains missing report diagnostics and exposes metadata status',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'history-display-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const good='11111111-1111-1111-1111-111111111111',missing='22222222-2222-2222-2222-222222222222';
 await fs.mkdir(path.join(root,good));await fs.mkdir(path.join(root,missing));
 await fs.writeFile(path.join(root,good,'summary.json'),JSON.stringify({status:'INCOMPLETE',contract:'demo',cases:[]}));
 await fs.writeFile(path.join(root,good,'bundle-index.json'),'{}');
 const original=console.log;let output;console.log=value=>{output=value;};
 try{await performanceCli(['history','--reports',root,'--json']);}finally{console.log=original;}
 const report=JSON.parse(output);assert.equal(report.runs[0].metadataStatus,'NO_SAMPLES');
 assert.equal(report.errors[0].status,'INCOMPLETE_REPORT');assert.ok(report.errors[0].error.includes('summary.json'));
});
