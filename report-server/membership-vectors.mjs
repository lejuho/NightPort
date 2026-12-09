import * as rt from '@midnight-ntwrk/compact-runtime';
import * as ocrt from '@midnight-ntwrk/onchain-runtime-v3';
import assert from 'node:assert/strict';

const bytesType=new rt.CompactTypeBytes(32);
const pathType=new rt.CompactTypeMerkleTreePath(8,bytesType);
const aligned=leaf=>({value:bytesType.toValue(leaf),alignment:bytesType.alignment()});
const leaf=s=>{const b=new Uint8Array(32);b.set(new TextEncoder().encode(s));return b;};
const pairAlignment=new rt.CompactTypeVector(2,rt.CompactTypeField).alignment();
// Mirrors the pinned ledger's MerklePath::root with the actual PC WASM
// implementations. No hand-written cryptographic primitive or cached answers.
export function rootOfPath(p){
  let acc=ocrt.valueToBigInt(ocrt.degradeToTransient(ocrt.leafHash(aligned(p.leaf)).value));
  for(const e of p.path){
    const pair=e.goes_left?[acc,e.sibling.field]:[e.sibling.field,acc];
    acc=ocrt.valueToBigInt(ocrt.transientHash(pairAlignment,pair.flatMap(ocrt.bigIntToValue)));
  }
  return {field:acc};
}
export function typed(v){
  if(typeof v==='bigint')return {kind:'field',value:v.toString()};
  if(typeof v==='boolean')return {kind:'boolean',value:v};
  if(v instanceof Uint8Array)return {kind:'bytes',hex:Buffer.from(v).toString('hex')};
  if(Array.isArray(v))return {kind:'array',items:v.map(typed)};
  return {kind:'struct',fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,typed(x)]))};
}
export function makeMembershipVectors(){
  const a=leaf('nightport-member-one'),b=leaf('nightport-member-two');
  let tree=new ocrt.StateBoundedMerkleTree(8).update(0n,aligned(a)).rehash();
  const oldRoot=rt.CompactTypeMerkleTreeDigest.fromValue(tree.root().value);
  const oldPath=pathType.fromValue(tree.pathForLeaf(0n,aligned(a)).value);
  tree=tree.update(1n,aligned(b)).rehash();
  const root=rt.CompactTypeMerkleTreeDigest.fromValue(tree.root().value);
  const pa=pathType.fromValue(tree.pathForLeaf(0n,aligned(a)).value);
  const pb=pathType.fromValue(tree.pathForLeaf(1n,aligned(b)).value);
  assert.deepEqual(rootOfPath(pa),root);assert.deepEqual(rootOfPath(pb),root);
  assert.deepEqual(rootOfPath(oldPath),oldRoot);assert.notEqual(root.field,oldRoot.field);
  const badPath=structuredClone(pa);badPath.path[0].sibling.field=(badPath.path[0].sibling.field+1n)%(rt.MAX_FIELD+1n);
  assert.notEqual(rootOfPath(badPath).field,root.field);
  const wrongLeaf=new Uint8Array(a);wrongLeaf[0]^=1;
  const row=(id,l,p,r,code)=>({id,circuit:'checkMembership',args:[typed(r)],witnesses:{memberLeaf:{kind:'typed',value:typed(l)},memberPath:{kind:'typed',value:typed(p)}},expect:code?{outcome:'reject',stage:'execute',code}:{outcome:'prove'}});
  return {schema:1,name:'merkle-membership',blockTimeSecs:1788000600,cases:[
    row('member-first',a,pa,root),row('member-second',b,pb,root),
    row('bad-leaf',wrongLeaf,pa,root,'NIGHTPORT_MEMBER_LEAF'),
    row('bad-path',a,badPath,root,'NIGHTPORT_MEMBER_PATH'),
    row('stale-root',a,oldPath,oldRoot,'NIGHTPORT_MEMBER_STALE_ROOT'),
    row('member-after',a,pa,root)
  ]};
}
