package com.kuiralabs.starter.counter

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.URI
import java.net.HttpURLConnection
import java.security.MessageDigest

object NightPortSuite {
    private fun hash(bytes: ByteArray) = MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it.toInt() and 255) }
    private fun canonical(value: Any?): String = when (value) {
        null, JSONObject.NULL -> "null"
        is JSONObject -> value.keys().asSequence().toList().sorted().joinToString(",", "{", "}") { JSONObject.quote(it) + ":" + canonical(value.get(it)) }
        is JSONArray -> (0 until value.length()).joinToString(",", "[", "]") { canonical(value.get(it)) }
        is String -> JSONObject.quote(value)
        else -> value.toString()
    }
    private fun get(url: String, body: JSONObject? = null): ByteArray {
        val connection = URI(url).toURL().openConnection() as HttpURLConnection
        connection.instanceFollowRedirects = false
        connection.connectTimeout = 10000
        connection.readTimeout = 15000
        try {
            if (body != null) {
                val bytes = body.toString().toByteArray(Charsets.UTF_8)
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setFixedLengthStreamingMode(bytes.size)
                connection.outputStream.use { it.write(bytes) }
            }
            require(connection.responseCode == 200) { "PC HTTP ${connection.responseCode}" }
            return connection.inputStream.use { input ->
                val output = java.io.ByteArrayOutputStream()
                val chunk = ByteArray(8192)
                while (true) {
                    val size = input.read(chunk)
                    if (size < 0) break
                    require(output.size() + size <= 2 * 1024 * 1024)
                    output.write(chunk, 0, size)
                }
                output.toByteArray()
            }
        } finally { connection.disconnect() }
    }
    fun run(context: Context, folder: File, parent: JSONObject, base: String, log: (String) -> Unit) {
        val state=if(parent.has("scenario"))NightPortScenario() else null
        try {
            val uri = URI(base)
            require(uri.scheme == "http" && uri.host == "127.0.0.1" && uri.port in 1..65535 &&
                uri.rawUserInfo == null && uri.rawQuery == null && uri.rawFragment == null && Regex("/s/[0-9a-f]{64}").matches(uri.rawPath))
            val suite = parent.getJSONObject("suite")
            require(suite.getInt("version") == 1 && suite.getString("isolation") == (if(state!=null) "sequential-state" else "fresh-context-per-case"))
            val cases = parent.getJSONArray("cases")
            val descriptors = suite.getJSONArray("cases")
            require(cases.length() in 2..16 && cases.length() == descriptors.length())
            val ids = HashSet<String>()
            for (i in 0 until cases.length()) require(ids.add(cases.getJSONObject(i).getString("id")))
            val runId = java.util.UUID.randomUUID().toString()
            val started = JSONObject(String(get("$base/start", JSONObject().put("clientRunId", runId)), Charsets.UTF_8))
            require(started.getString("clientRunId") == runId && started.getString("bundleHash") == hash(File(folder, "bundle-index.json").readBytes()))
            log(if(state!=null) "SCENARIO ${cases.length()}개 / 이전 상태를 이어서 실행" else "SUITE ${cases.length()}개 / 케이스별 새 상태·키 저장소")
            for (i in 0 until cases.length()) {
                val expected = cases.getJSONObject(i)
                val id = expected.getString("id")
                log("[${i + 1}/${cases.length()}] $id 시작")
                try {
                    val descriptor = descriptors.getJSONObject(i)
                    require(descriptor.getString("caseId") == id)
                    val childPath = descriptor.getString("basePath")
                    require(Regex("/s/[0-9a-f]{64}").matches(childPath))
                    val childBase = "http://127.0.0.1:${uri.port}$childPath"
                    val bytes = get("$childBase/bundle")
                    require(hash(bytes) == descriptor.getString("bundleHash")) { "케이스 번들 해시 불일치" }
                    val child = JSONObject(String(bytes, Charsets.UTF_8))
                    for (key in listOf("protocol", "schema", "compatibility", "contract", "environment", "files")) {
                        require(canonical(child.get(key)) == canonical(parent.get(key))) { "케이스 메타데이터 불일치: $key" }
                    }
                    require(canonical(child.opt("scenario")) == canonical(parent.opt("scenario")))
                    require(canonical(child.opt("executionComparison")) == canonical(parent.opt("executionComparison")))
                    require(!child.has("suite") && child.getJSONArray("cases").length() == 1 &&
                        canonical(child.getJSONArray("cases").getJSONObject(0)) == canonical(expected))
                    val caseFolder = File(folder, "case-$i")
                    require(caseFolder.mkdir()) { "케이스 폴더가 이미 존재합니다. 새 QR을 사용하세요." }
                    File(caseFolder, "bundle-index.json").writeBytes(bytes)
                    NightPortRunner.runOne(context, caseFolder, child, childBase, File(folder, "files"), log, state)
                    if(state!=null){
                        require(state.completedSteps==i+1) { "Scenario state was not committed" }
                        val receipt=JSONObject(File(caseFolder,"pc-verification.json").readText())
                        require(receipt.getString("status")=="PASS") { "Scenario step failed" }
                    }
                } catch (error: Exception) {
                    log("FAIL CASE $id / ${error.javaClass.simpleName}: ${error.message}")
                    if(state!=null){log("STOP 시나리오: 이후 단계는 실행하지 않습니다.");break}
                }
            }
            val bytes = get("$base/summary")
            val summary = JSONObject(String(bytes, Charsets.UTF_8))
            require(summary.getString("clientRunId") == runId)
            require(summary.getString("bundleHash") == hash(File(folder, "bundle-index.json").readBytes()))
            val results = summary.getJSONArray("cases")
            require(results.length() == cases.length())
            var passed = 0; var failed = 0; var proofs = 0
            for (i in 0 until results.length()) {
                val r = results.getJSONObject(i)
                require(r.getString("caseId") == cases.getJSONObject(i).getString("id"))
                when (r.getString("status")) { "PASS" -> passed++; "FAIL" -> failed++; "NOT_RUN", "VERIFYING" -> {}; else -> error("잘못된 결과 상태") }
                if (r.getBoolean("independentlyVerified")) proofs++
            }
            val pending = cases.length() - passed - failed
            val status = if (pending > 0) "INCOMPLETE" else if (failed > 0) "FAIL" else "PASS"
            require(summary.getString("status") == status && summary.getInt("passed") == passed &&
                summary.getInt("failed") == failed && summary.getInt("pending") == pending && summary.getInt("independentlyVerifiedProofs") == proofs)
            if (parent.has("executionComparison")) {
                val matches = (0 until results.length()).count { results.getJSONObject(it).optString("executionComparison") == "MATCH" }
                require(matches == summary.getInt("executionMatches"))
                require(status != "PASS" || matches == cases.length())
                log("PC/폰 실행 비교: " + matches + "/" + cases.length() + " MATCH")
            }
            File(folder, "suite-summary.json").writeBytes(bytes)
            log("SUITE $status / 통과 $passed / 실패 $failed / 미완료 $pending")
            log("독립 검증 증명 ${proofs}개 / 예상 거절은 기기 보고 기반")
            log("PC summary.json 및 폰 suite-summary.json 저장 완료")
        } catch (error: Exception) {
            log("SUITE INCOMPLETE / ${error.javaClass.simpleName}: ${error.message}")
        } finally { state?.close() }
    }
}
