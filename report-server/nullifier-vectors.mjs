import * as rt from '@midnight-ntwrk/compact-runtime';
import * as ocrt from '@midnight-ntwrk/onchain-runtime-v3';
import assert from 'node:assert/strict';
import {typed,rootOfPath} from './membership-vectors.mjs';
const bytes=new rt.CompactTypeBytes(32),pair=new rt.CompactTypeVector(2,bytes),pathType=new rt.CompactTypeMerkleTreePath(8,bytes);
const pad=s=>{const b=new Uint8Array(32),v=new TextEncoder().encode(s);if(v.length>32)throw Error('Domain exceeds 32 bytes');b.set(v);return b;};
export const commitment=secret=>rt.persistentHash(pair,[pad('nightport-note-v1'),secret]);
export const nullifier=secret=>rt.persistentHash(pair,[pad('nightport-nullifier-v1'),secret]);
export function noteVectors(){
 const secretA=new Uint8Array(32).fill(0x21),secretB=new Uint8Array(32).fill(0x43),wrongSecret=new Uint8Array(32).fill(0x65);
 const ca=commitment(secretA),cb=commitment(secretB),na=nullifier(secretA),nb=nullifier(secretB);
 const forged=new Uint8Array(na);forged[0]^=1;
 const aligned=b=>({value:bytes.toValue(b),alignment:bytes.alignment()});
 const tree=new ocrt.StateBoundedMerkleTree(8).update(0n,aligned(ca)).update(1n,aligned(cb)).rehash();
 const root=rt.CompactTypeMerkleTreeDigest.fromValue(tree.root().value);
 const pa=pathType.fromValue(tree.pathForLeaf(0n,aligned(ca)).value),pb=pathType.fromValue(tree.pathForLeaf(1n,aligned(cb)).value);
 assert.deepEqual(rootOfPath(pa),root);assert.deepEqual(rootOfPath(pb),root);
 for(const [a,b]of [[ca,cb],[na,nb],[ca,na],[cb,nb],[forged,na],[forged,nb],[commitment(wrongSecret),cb]])assert.notDeepEqual(a,b);
 return {secretA,secretB,wrongSecret,ca,cb,na,nb,forged,root,pa,pb};
}
export const EXPECTED=[
 ['register-a','registerNote',0,1,0,0,null],
 ['register-b','registerNote',1,2,0,0,null],
 ['consume-a','consume',2,3,0,1,null],
 ['reconsume-a','consume',3,3,1,1,'NIGHTPORT_NULLIFIER_USED'],
 ['forged-nullifier','consume',3,3,1,1,'NIGHTPORT_NULLIFIER_BINDING'],
 ['wrong-secret-b','consume',3,3,1,1,'NIGHTPORT_NOTE_SECRET'],
 ['check-unused','checkUnused',3,4,1,1,null],
 ['consume-b','consume',4,5,1,2,null],
 ['check-final','checkFinal',5,6,2,2,null]
];
export function makeNullifierTests(){
 const v=noteVectors(),u=n=>({kind:'uint64',value:String(n)});
 const inputs=[
  [typed(v.ca),u(1)],[typed(v.cb),u(2)],
  [typed(v.root),typed(v.na),u(3)],[typed(v.root),typed(v.na),u(4)],
  [typed(v.root),typed(v.forged),u(4)],[typed(v.root),typed(v.nb),u(4)],
  [typed(v.nb),typed(v.forged),u(4)],[typed(v.root),typed(v.nb),u(5)],
  [typed(v.na),typed(v.nb),typed(v.forged),u(6)]
 ];
 const cases=EXPECTED.map(([id,circuit,before,after,c0,c1,code],i)=>({id,circuit,args:inputs[i],witnesses:{
  noteSecret:{kind:'typed',value:typed(i===5?v.wrongSecret:i===7?v.secretB:v.secretA)},
  notePath:{kind:'typed',value:typed(i===5||i===7?v.pb:v.pa)},
  nextCounter:{kind:'counter-uint8',field:'attempts'}
 },expect:code?{outcome:'reject',stage:'execute',code}:{outcome:'prove'},ledgerAfter:{steps:String(after),consumed:String(c1)},privateAfter:{attempts:String(after)}}));
 return {schema:1,name:'nullifier-once',blockTimeSecs:1788000600,scenario:{mode:'sequential-v2',fields:['steps','consumed'],privateFields:['attempts']},cases};
}
