import {validateAssertions} from './assertions.mjs';
import {validateScenarioEvidence} from './scenario-v2.mjs';
export function validateExpectation(e) {
  if (!e || e.proofDataFile) throw new Error('지원하지 않는 기대값');
  validateAssertions(e);
  if (e.outcome === 'prove') return;
  if (e.outcome !== 'reject' || e.stage !== 'execute' || !/^NIGHTPORT_[A-Z0-9_]{1,80}$/.test(e.code ?? '')) throw new Error('reject는 execute 단계와 NIGHTPORT_ assertion 코드가 필요합니다.');
}
export function normalizeObservation(o) {
  if (!o || !['error','success'].includes(o.outcome) || !['compatibility','load','keys','execute','prove'].includes(o.stage)) throw new Error('잘못된 실행 관찰값');
  const errorType = o.errorType ?? null, errorCode = o.errorCode ?? null;
  if (errorType !== null && (typeof errorType !== 'string' || !/^[A-Za-z0-9_$]{1,128}$/.test(errorType))) throw new Error('잘못된 오류 타입');
  if (errorCode !== null && !/^NIGHTPORT_[A-Z0-9_]{1,80}$/.test(errorCode)) throw new Error('잘못된 assertion 코드');
  if (o.outcome === 'success' && (errorType !== null || errorCode !== null)) throw new Error('성공 관찰값에 오류가 포함돼 있습니다.');
  if(o.scenarioState!==undefined)validateScenarioEvidence(o.scenarioState,o.ledger);
  return { outcome:o.outcome, stage:o.stage, errorType, errorCode,
    ...(o.scenarioState!==undefined?{scenarioState:o.scenarioState,ledger:o.ledger}:{}) };
}
export function evaluateObservation(expect, observation) {
  validateExpectation(expect);
  const o=normalizeObservation(observation);
  const matched=expect.outcome==='reject' && o.outcome==='error' && o.stage===expect.stage && o.errorType==='CircuitExecutionException' && o.errorCode===expect.code;
  return { status:matched?'PASS':'FAIL', independentlyVerified:false,
    verificationKind:'device-execution-observation', trust:'device-reported',
    expected:expect, observed:o, matched,
    reason: matched?'EXPECTED_REJECTION_MATCHED':o.outcome==='success'?'EXPECTED_REJECTION_NOT_OBSERVED':'UNEXPECTED_ERROR' };
}
