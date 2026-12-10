import fs from 'node:fs/promises';
import path from 'node:path';
import {witnessSupport} from './compiler-types.mjs';

export const DRAFT_MARKER='NIGHTPORT_WITNESS_NOT_IMPLEMENTED';
export function witnessScaffold(witnesses){
  if(!witnesses.length)throw Error('No compiler witnesses: omit --witness-module');
  const functions=witnesses.map(w=>{
    const s=witnessSupport(w);
    const params=w.arguments.map((_,i)=>'arg'+i);
    return `  // Arguments in compiler order: ${JSON.stringify(s.argumentsShape)}\n  // Result shape: ${JSON.stringify(s.valueShape)}\n  ${JSON.stringify(w.name)}(context${params.length?', '+params.join(', '):''}) {\n    // Read context.privateState; return [nextPrivateState, value].\n    // Uint/Field: bigint; Bytes: Uint8Array; Vector: Array; Struct: object.\n    // Implement this body and remove the following throw.\n    throw Error('${DRAFT_MARKER}: ${w.name}');\n  }`;
  });
  return '// Portable synchronous witness adapter. No host dependencies.\n// 한국어: 비공개 상태는 context.privateState에서 읽고 [다음 상태, 반환값]을 반환하세요.\nexport const witnesses = {\n'+functions.join(',\n')+'\n};\n';
}

// Reserve every new file before writing. Never overwrite existing files or symlinks.
export async function writeNewDrafts(files){
  const resolved=files.map(([p,s])=>[path.resolve(p),s]);
  const keys=resolved.map(([p])=>process.platform==='win32'?p.toLowerCase():p);
  if(new Set(keys).size!==keys.length)throw Error('Test settings and witness module must use different paths');
  const opened=[];
  try {
    for(const [p,s] of resolved){await fs.mkdir(path.dirname(p),{recursive:true});const handle=await fs.open(p,'wx');opened.push({p,s,handle});}
    for(const f of opened)await f.handle.writeFile(f.s,'utf8');
  } catch(e){
    for(const f of opened){await f.handle.close().catch(()=>{});await fs.unlink(f.p).catch(()=>{});}
    throw e;
  } finally {for(const f of opened)await f.handle.close().catch(()=>{});}
}
