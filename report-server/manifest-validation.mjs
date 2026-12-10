import {validateAssertionErrors} from './assertion-errors.mjs';
import {validateEnvironmentInitialization} from './initialization.mjs';
import {hasAssertions} from './assertions.mjs';
import {validateScenario} from './scenario.mjs';
import { validateExpectation } from './rejection-policy.mjs';
import { validateInputs } from './typed-inputs.mjs';
const requireValue = (ok, message) => { if (!ok) throw new Error(message); };
export function validateManifest(m) {
  requireValue(m.executionComparison === undefined || (m.executionComparison?.mode === 'proof-data-v1' && Object.keys(m.executionComparison).length === 1), '잘못된 executionComparison');
  requireValue(m.schema === 2 && /^[A-Za-z0-9_-]{1,64}$/.test(m.contract?.name ?? ''), 'schema 2와 안전한 컨트랙트 이름이 필요합니다.');
  requireValue(m.compatibility?.compactc === '0.31.0' && m.compatibility?.compactRuntime === '0.16.0' && m.compatibility?.kuira === '0.1.0-alpha05', '지원하지 않는 버전 조합');
  requireValue(Array.isArray(m.contract.circuits) && m.contract.circuits.length >= 1 && m.contract.circuits.length <= 16 && Array.isArray(m.cases) && m.cases.length >= 1 && m.cases.length <= 16, '회로 1~16개와 케이스 1~16개가 필요합니다.');
  validateScenario(m);
  const e = m.environment;
  const circuitNames = new Set();
  for(const c of m.contract.circuits) {
    requireValue(/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(c.name) && !['__proto__','constructor','prototype'].includes(c.name), 'Invalid circuit name');
    requireValue(!circuitNames.has(c.name), 'Duplicate circuit name'); circuitNames.add(c.name);
  }
  validateAssertionErrors(m.assertionErrors,[...circuitNames]);
  const ids = new Set();
  for (const t of m.cases) {
    const c = m.contract.circuits.find(c => c.name === t.circuit);
    requireValue(c !== undefined, 'Unknown case circuit');
    requireValue(!ids.has(t.id), "중복 case id"); ids.add(t.id);
  requireValue(/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(c.name), '잘못된 회로 이름');
  requireValue(t.circuit === c.name && typeof t.id === 'string' && t.id.length > 0 && t.id.length <= 128, '케이스/회로 불일치');
  validateInputs(t);
  validateExpectation(t.expect);
  if(Object.values(t.witnesses).some(w=>w.kind==='module'))requireValue(m.witnessModule?.format==='portable-js-v1' && /^[0-9a-f]{64}$/.test(m.witnessModule.sha256??'') && m.executionComparison?.mode==='proof-data-v1','Module witness requires packaged module metadata and PC comparison');
  requireValue(!hasAssertions(t.expect) || m.executionComparison?.mode === 'proof-data-v1', 'Value assertions require executionComparison proof-data-v1');
  requireValue(!t.afterReject, 'afterReject 자동 연속 실행은 아직 지원하지 않습니다.');
  }
  requireValue(e?.networkId === 'undeployed' && !e.onChainStateFile, 'Only locally constructed state is supported');
  validateEnvironmentInitialization(e);
  requireValue(/^[0-9a-f]{64}$/.test(e.contractAddress) && /^[0-9a-fA-F]{64}$/.test(e.coinPublicKeyHex), '주소/공개 키 형식 오류');
  requireValue(Number.isSafeInteger(e.blockTimeSecs) && e.blockTimeSecs > 0 && e.blockTimeSecs < 100000000000, 'Unix 초 정수가 필요합니다.');
}
