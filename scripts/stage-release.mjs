import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {verifyBytes} from '../report-server/verifier-install.mjs';
// Existing, built artifacts only. Never signs, builds or publishes implicitly.
const [version,binary,apk,cli,origin,out]=process.argv.slice(2);
if(!out||!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version))throw Error('Usage: node scripts/stage-release.mjs <version> <linux-x64-verifier> <signed-apk> <cli.tgz> <HTTPS-release-base> <new-output-directory>');
const base=new URL(origin);if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw Error('Expected HTTPS release base');
const hash=b=>createHash('sha256').update(b).digest('hex');
const v=await fs.readFile(binary),a=await fs.readFile(apk),c=await fs.readFile(cli);
const name='nightport-native-verifier-linux-x64';
const manifest={schema:1,version,platform:'linux-x64',sha256:hash(v),bytes:v.length,url:origin.replace(/\/$/,'')+'/'+name};
await verifyBytes(v,manifest);
if(a.subarray(0,2).toString()!=='PK'||c[0]!==31||c[1]!==139)throw Error('Expected APK ZIP and npm gzip archive');
await fs.mkdir(out);const artifacts={[name]:v,['nightport-'+version+'.apk']:a,['nightport-cli-'+version+'.tgz']:c,'verifier-release.json':Buffer.from(JSON.stringify(manifest,null,2)+'\n')};
for(const [n,b] of Object.entries(artifacts))await fs.writeFile(path.join(out,n),b,{flag:'wx'});
await fs.writeFile(path.join(out,'SHA256SUMS'),Object.entries(artifacts).map(([n,b])=>hash(b)+'  '+n).join('\n')+'\n',{flag:'wx'});
console.log('Staged '+out+'. APK signature, binary ABI and proof compatibility still require release validation. Nothing published.');
