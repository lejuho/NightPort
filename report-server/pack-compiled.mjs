import {hasAssertions} from './assertions.mjs';
import {splitCircuits} from './proof-circuits.mjs';
import {compilerInfo,validateCompilerWitnesses} from './compiler-types.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { sha } from './server.mjs';
import { validateManifest } from './manifest-validation.mjs';

export function asScript(source) {
  const imports = source.match(/^import[^\r\n]*;\r?$/gm) ?? [];
  if (imports.length !== 1 || !/^import \* as __compactRuntime from ['"]@midnight-ntwrk\/compact-runtime['"];\r?$/.test(imports[0]))
    throw new Error('지원하지 않는 compiler import 구조');
  let js = source.replace(imports[0], '').replace(/^export (?=(?:class|function|const|let|var)\s)/gm, '');
  if (/^\s*(?:import|export)\s/m.test(js) || !js.includes("checkRuntimeVersion('0.16.0')")) throw new Error('지원하지 않는 모듈/런타임 구조');
  new Script(js); // 구문만 검사하며 계약 코드를 여기서 실행하지 않습니다.
  return js;
}

export async function packCompiled(managed, output, name, entry, referenceFixture, testCase = null, witnessModule = null) {
  const info = await compilerInfo(path.join(managed, 'compiler/contract-info.json'));
  if (info['compiler-version'] !== '0.31.0' || info['runtime-version'] !== '0.16.0') throw new Error('compactc 0.31.0 / runtime 0.16.0 필요');
  const selectedCase = testCase ?? { id: 'normal', circuit: entry, args: [], witnesses: {}, expect: { outcome: 'prove' } };
  const {circuits:entries} = splitCircuits(info);
  const selected = entries.filter(c => c.name === entry);
  if(entries.length < 1 || entries.length > 16 || entries.some(c => c.pure !== false || c.proof !== true) ||
     selected.length !== 1 || selected[0].arguments?.length !== selectedCase.args.length ||
     selectedCase.circuit !== entry || (info.contracts?.length ?? 0) !== 0) throw Error('Circuit metadata/argument mismatch');

  validateCompilerWitnesses(info,selectedCase);
  const names = (info.witnesses ?? []).map(w => w.name).sort();
  if (JSON.stringify(names) !== JSON.stringify(Object.keys(selectedCase.witnesses).sort())) throw new Error('컴파일 메타데이터와 witness 이름 불일치');
  if ((info.witnesses ?? []).some(w => w.arguments?.length !== 0 && selectedCase.witnesses[w.name]?.kind !== 'module')) throw new Error('인자 없는 정적 witness만 지원합니다.');
  if(Object.values(selectedCase.witnesses).some(w=>w.kind==='module')&&!witnessModule)throw Error('Module witness requires a packaged witnessModule');
  const m = { schema: 2, compatibility: { compactc: '0.31.0', compactRuntime: '0.16.0', kuira: '0.1.0-alpha05' },
    contract: { name, js: 'contract/contract-script.js', circuits: entries.map(c => ({ name: c.name, prover: `keys/${c.name}.prover`, verifier: `keys/${c.name}.verifier`, zkir: `zkir/${c.name}.bzkir` })) },
    environment: { networkId: 'undeployed', contractAddress: '22'.repeat(32), coinPublicKeyHex: '00'.repeat(32), blockTimeSecs: Math.floor(Date.now()/1000), constructorArgs: [], initialPrivateState: '{}' },
    cases: [selectedCase] };
  if(hasAssertions(selectedCase.expect))m.executionComparison={mode:'proof-data-v1'};
  if(witnessModule){m.witnessModule={format:'portable-js-v1',sha256:witnessModule.sha256};m.executionComparison={mode:'proof-data-v1'};}
  validateManifest(m);
  const js = Buffer.from(asScript(await readFile(path.join(managed, 'contract/index.js'), 'utf8')) + (witnessModule?.program??''));
  const artifacts = new Map([[m.contract.js, js]]);
  for (const p of m.contract.circuits.flatMap(c => [c.prover,c.verifier,c.zkir])) artifacts.set(p, await readFile(path.join(managed, p)));
  const vk = artifacts.get(m.contract.circuits.find(c => c.name === entry).verifier);
  if (referenceFixture) {
    const ref = JSON.parse((await readFile(path.join(referenceFixture, 'manifest.json'), 'utf8')).replace(/^\uFEFF/, ''));
    const oldVk = await readFile(path.join(referenceFixture, ref.contract.circuits[0].verifier));
    if (sha(vk) === sha(oldVk)) throw new Error('기존 counter와 검증 키가 같습니다. 다른 회로가 컴파일됐는지 확인하세요.');
  }
  for (const [name, bytes] of artifacts) { const p = path.join(output, name); await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, bytes); }
  await writeFile(path.join(output, 'manifest.json'), JSON.stringify(m, null, 2));
  return { contractName: name, circuitId: entry, verifierKeySha256: sha(vk), manifest: path.join(output, 'manifest.json') };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [managed, output, name, entry, reference] = process.argv.slice(2);
    if (!managed || !output || !name || !entry) throw new Error('사용법: node pack-compiled.mjs <managed> <output> <name> <entry> [기존 fixture]');
    console.log(JSON.stringify(await packCompiled(managed, output, name, entry, reference), null, 2));
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
