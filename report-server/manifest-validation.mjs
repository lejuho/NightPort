import { validateExpectation } from './rejection-policy.mjs';
import { validateInputs } from './typed-inputs.mjs';
const requireValue = (ok, message) => { if (!ok) throw new Error(message); };
export function validateManifest(m) {
  requireValue(m.executionComparison === undefined || (m.executionComparison?.mode === 'proof-data-v1' && Object.keys(m.executionComparison).length === 1), '잘못된 executionComparison');
  requireValue(m.schema === 2 && /^[A-Za-z0-9_-]{1,64}$/.test(m.contract?.name ?? ''), 'schema 2와 안전한 컨트랙트 이름이 필요합니다.');
  requireValue(m.compatibility?.compactc === '0.31.0' && m.compatibility?.compactRuntime === '0.16.0' && m.compatibility?.kuira === '0.1.0-alpha05', '지원하지 않는 버전 조합');
  requireValue(m.contract.circuits?.length === 1 && Array.isArray(m.cases) && m.cases.length >= 1 && m.cases.length <= 16, '회로 1개와 케이스 1~16개가 필요합니다.');
  const c = m.contract.circuits[0], e = m.environment;
  const ids = new Set();
  for (const t of m.cases) {
    requireValue(!ids.has(t.id), "중복 case id"); ids.add(t.id);
  requireValue(/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(c.name), '잘못된 회로 이름');
  requireValue(t.circuit === c.name && typeof t.id === 'string' && t.id.length > 0 && t.id.length <= 128, '케이스/회로 불일치');
  validateInputs(t);
  validateExpectation(t.expect);
  requireValue(!t.afterReject, 'afterReject 자동 연속 실행은 아직 지원하지 않습니다.');
  }
  requireValue(e?.networkId === 'undeployed' && Array.isArray(e.constructorArgs) && e.constructorArgs.length === 0 && typeof e.initialPrivateState === 'string' && e.initialPrivateState.trim() === '{}' && !e.onChainStateFile, '새 오프라인 초기 상태만 지원합니다.');
  requireValue(/^[0-9a-f]{64}$/.test(e.contractAddress) && /^[0-9a-fA-F]{64}$/.test(e.coinPublicKeyHex), '주소/공개 키 형식 오류');
  requireValue(Number.isSafeInteger(e.blockTimeSecs) && e.blockTimeSecs > 0 && e.blockTimeSecs < 100000000000, 'Unix 초 정수가 필요합니다.');
}
