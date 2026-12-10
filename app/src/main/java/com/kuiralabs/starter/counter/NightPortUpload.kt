package com.kuiralabs.starter.counter

import android.os.Build
import android.os.SystemClock
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.security.MessageDigest

object NightPortUpload {
    fun send(base: String, folder: File, index: JSONObject, hex: String, deviceReport: JSONObject, log: (String) -> Unit, filesRoot: File = File(folder, "files")) {
        val uri = NightPortNetwork.session(base)
        val bundleHash = hash(File(folder, "bundle-index.json").readBytes())
        val transactionHash = hash(hex.chunked(2).map { it.toInt(16).toByte() }.toByteArray())
        val caseId = index.getJSONArray("cases").getJSONObject(0).getString("id")
        val body = JSONObject()
            .put("bundleHash", bundleHash).put("caseId", caseId).put("transactionHex", hex)
            .put("device", JSONObject().put("model", Build.MODEL).put("androidApi", Build.VERSION.SDK_INT)
                .put("runnerVersion", "bundle-runner/6")
                .put("executeMs", deviceReport.getLong("executeMs")).put("proveMs", deviceReport.getLong("proveMs")))
        body.put("measurement", JSONObject(File(folder, "measurement.json").readText()))
        if (index.has("executionComparison")) {
            val params = JSONObject(File(folder, "tx-params.json").readText())
            body.put("execution", JSONObject().put("outcome", "success").put("proofData", params.getJSONObject("proof_data")))
        }
        val expectedValues = index.getJSONArray("cases").getJSONObject(0).getJSONObject("expect")
        val hasAssertions = expectedValues.has("result") || expectedValues.has("ledger")
        if (hasAssertions) body.getJSONObject("execution").put("assertionObservations", JSONObject(File(folder,"assertion-observations.json").readText()))
        if(File(folder,"scenario-state.json").isFile)body.getJSONObject("execution").put("scenarioState",JSONObject(File(folder,"scenario-state.json").readText()))
        if(index.has("scenario"))body.getJSONObject("execution").put("ledger",JSONObject(File(folder,"scenario-ledger.json").readText()))
        log("UPLOAD 증명과 측정값을 PC로 전송 중…")
        // 같은 트랜잭션 재전송은 서버에서 동일 runId로 처리합니다.
        var accepted: JSONObject? = null
        for (attempt in 0..2) {
            try { accepted = request("$base/reports", body); break }
            catch (e: IOException) { if (attempt == 2) throw e; Thread.sleep(1000) }
        }
        val runId = requireNotNull(accepted).getString("runId")
        require(Regex("[0-9a-f-]{36}").matches(runId)) { "잘못된 검증 작업 ID" }
        File(folder, "pc-run-id.txt").writeText(runId)
        log("VERIFY PC 네이티브 검증 대기 중…")
        val deadline = SystemClock.elapsedRealtime() + 150_000
        while (SystemClock.elapsedRealtime() < deadline) {
            val response = try { request("$base/runs/$runId", null) }
            catch (e: IOException) { Thread.sleep(1000); continue }
            require(response.getString("runId") == runId && response.getString("caseId") == caseId &&
                response.getString("bundleHash") == bundleHash && response.getString("transactionSha256") == transactionHash) {
                "PC 응답과 이번 테스트가 일치하지 않습니다."
            }
            when (response.getString("status")) {
                "VERIFYING" -> Thread.sleep(500)
                "FAIL" -> {
                    File(folder, "pc-verification.json").writeText(response.toString(2))
                    throw IllegalStateException("PC 검증 실패: ${response.optString("error")}")
                }
                "PASS" -> {
                    require(response.getBoolean("independentlyVerified"))
                    val report = response.getJSONObject("report")
                    val vkPath = NightPortCircuits.selected(index).getString("verifier")
                    val vkHash = hash(File(filesRoot, vkPath).readBytes())
                    require(report.getString("status") == "PASS" && report.getBoolean("independentlyVerified") &&
                        report.getString("scope") == "single-contract-call-proof-only" &&
                        report.getString("transactionSha256") == transactionHash &&
                        report.getString("bundleIndexSha256") == bundleHash && report.getString("verifierKeySha256") == vkHash) {
                        "PC 검증 보고서의 대상/범위가 일치하지 않습니다."
                    }
                    require(report.getInt("adapterVersion") == 5 &&
                        report.getString("contractName") == index.getJSONObject("contract").getString("name") &&
                        report.getString("circuitId") == index.getJSONArray("cases").getJSONObject(0).getString("circuit")) {
                        "PC 검증기 버전 또는 컨트랙트/회로가 일치하지 않습니다."
                    }
                    if (hasAssertions) {
                        require(response.getJSONObject("assertions").getString("status") == "PASS") { "PC value assertions did not pass" }
                        log("PASS expected return/ledger assertions: " + response.getJSONObject("assertions").getJSONArray("checks").length())
                    }
                    val controls = report.getJSONObject("negativeControls")
                    require(listOf("zeroProof", "changedProof", "changedAddress").all { controls.getString(it) == "REJECTED" })
                    File(folder, "pc-verification.json").writeText(response.toString(2))
                    if (index.has("executionComparison")) {
                        require(response.getJSONObject("executionComparison").getString("status") == "MATCH")
                        log("PASS PC/폰 실행 결과 일치 (기기 보고 데이터 비교)")
                    }
                    log("PASS PC 독립 검증: ${report.getLong("verifyMs")}ms")
                    log("PASS 변조 대조군 3개 거절")
                    log("PC 보고서 저장 완료 / 폰 사본: pc-verification.json")
                    log("검증 범위: 호출 증명 / 온체인 제출 없음")
                    return
                }
                else -> throw IllegalStateException("알 수 없는 PC 검증 상태")
            }
        }
        throw IOException("PC 검증 응답 대기 시간 초과. PC 터미널과 reports/verified를 확인하세요.")
    }

    fun sendObservation(base: String, folder: File, index: JSONObject, observation: JSONObject, log: (String) -> Unit) {
        val uri = NightPortNetwork.session(base)
        val bundleHash = hash(File(folder, "bundle-index.json").readBytes())
        val test = index.getJSONArray("cases").getJSONObject(0)
        val caseId = test.getString("id")
        val expect = test.getJSONObject("expect")
        NightPortOutcome.validate(expect)
        val body = JSONObject().put("kind", "execution-observation").put("bundleHash", bundleHash)
            .put("caseId", caseId).put("observation", observation)
        if (File(folder, "measurement.json").isFile) body.put("measurement", JSONObject(File(folder, "measurement.json").readText()))
        File(folder, "execution-observation.json").writeText(body.toString(2))
        log("UPLOAD 실행 결과를 PC로 전송 중…")
        var accepted: JSONObject? = null
        for (attempt in 0..2) {
            try { accepted = request("$base/reports", body); break }
            catch (e: IOException) { if (attempt == 2) throw e; Thread.sleep(1000) }
        }
        val runId = requireNotNull(accepted).getString("runId")
        require(Regex("[0-9a-f-]{36}").matches(runId))
        val response = request("$base/runs/$runId", null)
        require(response.getString("runId") == runId && response.getString("caseId") == caseId && response.getString("bundleHash") == bundleHash)
        require(!response.getBoolean("independentlyVerified") && response.getString("trust") == "device-reported" &&
            response.getString("verificationKind") == "device-execution-observation")
        val observed = response.getJSONObject("observed")
        for (key in listOf("outcome", "stage", "errorType", "errorCode")) {
            require(if (observation.isNull(key)) observed.isNull(key) else observation.getString(key) == observed.getString(key))
        }
        val expected = response.getJSONObject("expected")
        for (key in listOf("outcome", "stage", "code")) {
            require(if (expect.isNull(key)) expected.isNull(key) else expect.getString(key) == expected.getString(key))
        }
        val matched = expect.getString("outcome") == "reject" && observed.getString("outcome") == "error" &&
            observed.getString("stage") == expect.getString("stage") &&
            observed.optString("errorType") == "CircuitExecutionException" && observed.optString("errorCode") == expect.getString("code")
        val comparisonMatch = !index.has("executionComparison") || response.getJSONObject("executionComparison").getString("status") == "MATCH"
        require(response.getString("status") == (if (matched && comparisonMatch) "PASS" else "FAIL"))
        require(response.getBoolean("matched") == matched)
        File(folder, "pc-test-result.json").writeText(response.toString(2))
        if (matched && comparisonMatch) {
            if (index.has("executionComparison")) log("PASS PC/폰 assertion 거절 결과 일치")
            log("PASS TEST 예상한 거절: " + observed.getString("stage") + " / " + observed.getString("errorCode"))
        } else {
            log("FAIL TEST 기대 결과와 불일치: " + response.getString("reason"))
            log("관찰: " + observed.getString("outcome") + " / " + observed.getString("stage") + " / " + observed.optString("errorCode"))
        }
        log("PC 저장 완료 / 기기 보고 기반 판정 — 암호학적 독립 검증 아님")
    }

    private fun request(url: String, body: JSONObject?): JSONObject {
        val connection = URI(url).toURL().openConnection() as HttpURLConnection
        NightPortNetwork.configure(connection)
        connection.connectTimeout = 10_000
        connection.readTimeout = 15_000
        try {
            if (body != null) {
                val bytes = body.toString().toByteArray(Charsets.UTF_8)
                require(bytes.size <= 2 * 1024 * 1024) { "업로드 제한 2 MiB" }
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setFixedLengthStreamingMode(bytes.size)
                connection.outputStream.use { it.write(bytes) }
            }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.use { source ->
                val out = java.io.ByteArrayOutputStream()
                val buffer = ByteArray(8192)
                while (true) {
                    val count = source.read(buffer)
                    if (count < 0) break
                    require(out.size() + count <= 1024 * 1024) { "PC 응답 크기 제한" }
                    out.write(buffer, 0, count)
                }
                out.toString("UTF-8")
            } ?: "{}"
            if (code != 200 && code != 202) {
                val message = runCatching { JSONObject(text).optString("error") }.getOrDefault("")
                throw IllegalStateException("PC HTTP $code: $message")
            }
            return JSONObject(text)
        } finally { connection.disconnect() }
    }

    private fun hash(bytes: ByteArray): String = MessageDigest.getInstance("SHA-256")
        .digest(bytes).joinToString("") { "%02x".format(it.toInt() and 255) }
}
