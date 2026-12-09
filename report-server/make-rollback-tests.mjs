import fs from 'node:fs/promises';
import {makeMembershipVectors} from './membership-vectors.mjs';
const base=makeMembershipVectors().cases;
const first=base[4],latest=base[0],bad=base[3],second=base[1];
const witness=c=>({...structuredClone(c.witnesses),nextCounter:{kind:'counter-uint8',field:'attempts'}});
const uint=value=>({kind:'uint64',value:String(value)}),bool=value=>({kind:'boolean',value});
const row=(id,circuit,args,c,count,expect={outcome:'prove'})=>({id,circuit,args,witnesses:witness(c),expect,ledgerAfter:{steps:String(count)},privateAfter:{attempts:String(count)}});
const m={schema:1,name:'merkle-rollback',blockTimeSecs:1788000600,scenario:{mode:'sequential-v2',fields:['steps'],privateFields:['attempts']},cases:[
  row('insert-first','insert',[first.witnesses.memberLeaf.value,uint(1)],first,1),
  row('member-first','verify',[first.args[0],uint(2),bool(false)],first,2),
  row('insert-second','insert',[second.witnesses.memberLeaf.value,uint(3)],latest,3),
  row('stale-rollback','verify',[first.args[0],uint(4),bool(true)],first,3,{outcome:'reject',stage:'execute',code:'NIGHTPORT_MEMBER_STALE_ROOT'}),
  row('path-rollback','verify',[bad.args[0],uint(4),bool(true)],bad,3,{outcome:'reject',stage:'execute',code:'NIGHTPORT_MEMBER_PATH'}),
  row('member-after','verify',[latest.args[0],uint(4),bool(false)],latest,4)
]};
await fs.writeFile(process.argv[2],JSON.stringify(m,null,2));
console.log('Prepared 6 steps: 4 successes, 2 mutation-before-rejection rollbacks.');
