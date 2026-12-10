package com.kuiralabs.starter.counter

import android.content.Context
import android.content.ContextWrapper
import android.os.SystemClock
import com.midnight.kuira.core.compact.CircuitExecutor
import com.midnight.kuira.core.compact.LocalProofProvider
import com.midnight.kuira.core.compact.proving.ProvingKeyManager
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest

object NightPortRunner {
    fun run(context: Context, folder: File, index: JSONObject, sessionBase: String, log: (String) -> Unit) {
        try { NightPortPreflight.check(context, folder, index, sessionBase, log) }
        catch (e: Exception) {
            File(folder, "preflight-error.txt").writeText(e.stackTraceToString())
            log("STOP before circuit execution: " + e.message)
            return
        }
        if (index.has("suite")) {
            NightPortSuite.run(context, folder, index, sessionBase, log)
        } else runOne(context, folder, index, sessionBase, File(folder, "files"), log)
    }
    internal fun runOne(
        context: Context,
        folder: File,
        index: JSONObject,
        sessionBase: String,
        sharedFiles: File,
        log: (String) -> Unit,
        scenario: NightPortScenario? = null
    ) {
        var stage = "compatibility"
        scenario?.begin()

        try {
            File(folder, "measurement.json").writeText(NightPortMeasurement.capture(context).toString(2))
            val compatibility = index.getJSONObject("compatibility")
            require(compatibility.getString("compactc") == "0.31.0")
            require(compatibility.getString("compactRuntime") == "0.16.0") {
                "이 실행기는 runtime 0.16.0만 지원합니다."
            }
            require(compatibility.getString("kuira") == "0.1.0-alpha05") {
                "Kuira alpha05용 번들이 필요합니다."
            }

            val contract = index.getJSONObject("contract")
            val circuits = contract.getJSONArray("circuits")
            val cases = index.getJSONArray("cases")
            val env = index.getJSONObject("environment")

            val contractName = contract.getString("name")
            require(Regex("[A-Za-z0-9_-]{1,64}").matches(contractName))
            require(circuits.length() in 1..16 && cases.length() == 1) {
                "회로는 1~16개, 실행 케이스는 하나여야 합니다."
            }
            val circuit = NightPortCircuits.selected(index)
            val test = cases.getJSONObject(0)
            val circuitName = circuit.getString("name")
            require(Regex("[A-Za-z_][A-Za-z0-9_]{0,63}").matches(circuitName))
            require(test.getString("circuit") == circuitName)
            log("BUNDLE $contractName / $circuitName / runner v6")
            val argumentExpressions = NightPortInputs.arguments(test)
            val witnessProviders = NightPortInputs.witnesses(test).toMutableMap()
            require(!test.getJSONObject("witnesses").has(NightPortAssertions.CALLBACK)) { "Reserved assertion callback" }
            val expectedValues = test.getJSONObject("expect")
            val assertionCapture = if (expectedValues.has("result") || expectedValues.has("ledger")) NightPortAssertions(folder) else null
            if (assertionCapture != null) {
                require(index.has("executionComparison")) { "Assertions require PC execution comparison" }
                witnessProviders[NightPortAssertions.CALLBACK] = assertionCapture.provider
            }
            require(!test.getJSONObject("witnesses").has(NightPortCrypto.CALLBACK)) { "Reserved native callback name" }
            NightPortCrypto.ensureReady(context)
            log("PASS native hash self-test: 80 PC reference vectors")
            witnessProviders[NightPortCrypto.CALLBACK] = NightPortCrypto.provider
            if(scenario!=null){require(!witnessProviders.containsKey("__nightport_capture"));witnessProviders["__nightport_capture"]=scenario.capture}
            NightPortOutcome.validate(test.getJSONObject("expect"))
            require(!test.getJSONObject("expect").has("proofDataFile")) {
                "이번 실행기는 golden 비교를 아직 지원하지 않습니다."
            }
            require(!test.has("afterReject"))
            require(env.getString("networkId") == "undeployed")
            require(!env.has("onChainStateFile"))

            val address = env.getString("contractAddress")
            val coinHex = env.getString("coinPublicKeyHex")
            require(Regex("[0-9a-fA-F]{64}").matches(address))
            require(Regex("[0-9a-fA-F]{64}").matches(coinHex))

            val filesRoot = sharedFiles.canonicalFile
            val entries = index.getJSONArray("files")

            // 사용할 파일은 반드시 색인에 있고 해시가 일치해야 합니다.
            fun artifact(relative: String): File {
                val file = File(filesRoot, relative).canonicalFile
                require(file.path.startsWith(filesRoot.path + File.separator)) {
                    "파일 경로가 번들 밖을 가리킵니다."
                }
                val matches = (0 until entries.length())
                    .map { entries.getJSONObject(it) }
                    .filter { it.getString("path") == relative }
                require(matches.size == 1) { "색인 파일 항목이 없거나 중복됐습니다." }

                val entry = matches.single()
                require(file.isFile && file.length() == entry.getLong("bytes"))
                require(hash(file).equals(entry.getString("sha256"), true)) {
                    "실행 직전 파일 해시 불일치"
                }
                return file
            }

            stage = "load"
            val rawJs = artifact(contract.getString("js")).readText()
            val bridge = context.assets.open("nightport/merkle-bridge.js").bufferedReader().use { it.readText() }
            val hashBridge = context.assets.open("nightport/hash-bridge.js").bufferedReader().use { it.readText() }
            val bytesBridge = context.assets.open("nightport/bytes-bridge.js").bufferedReader().use { it.readText() }
            val bridgedJs = bridge + "\n" + hashBridge + "\n" + bytesBridge + "\n" + NightPortInputs.wrapTyped(rawJs,test)
            val scenarioBridge = if(index.optJSONObject("scenario")?.optString("mode")=="sequential-v2")
                context.assets.open("nightport/scenario-v2.js").bufferedReader().use { it.readText() } else ""
            val initializedJs = NightPortInitialization.wrap(bridgedJs,env)
            val scenarioJs = scenario?.wrap(initializedJs + "\n" + scenarioBridge,index) ?: initializedJs
            val originalJs = assertionCapture?.wrap(context,scenarioJs,test) ?: scenarioJs
            val comparing = index.has("executionComparison")
            val js = if (comparing) "Date.now = () => " + env.getLong("blockTimeSecs") + " * 1000; Math.random = () => { throw Error('Nondeterministic randomness is unsupported'); };\n" + originalJs else originalJs
            require(js.contains("checkRuntimeVersion('0.16.0')")) {
                "컨트랙트의 런타임 버전 검사를 확인하지 못했습니다."
            }
            require(!Regex("(?m)^\\s*(import|export)\\s").containsMatchIn(js)) {
                "ES module이 아닌 script 형식이 필요합니다."
            }

            val proverFile = artifact(circuit.getString("prover"))
            val verifierFile = artifact(circuit.getString("verifier"))
            val zkirFile = artifact(circuit.getString("zkir"))
            log("PASS 실행 대상 4개 파일 재검사")

            // 앱의 기존 지갑 키 저장소와 격리.
            val isolatedRoot = File(folder, "prover-work").apply { mkdirs() }
            val isolatedContext = object : ContextWrapper(context.applicationContext) {
                override fun getFilesDir(): File = isolatedRoot
            }
            val keyManager = ProvingKeyManager(isolatedContext)

            stage = "keys"
            log("증명 파라미터 준비 중…")
            // APK에 포함된 공개 wallet/SRS 산출물만 복사. 다운로드 폴백 없음.
            keyManager.installWalletKeysFromAssets()
            require(keyManager.hasBLSParams()) {
                "APK에 필요한 BLS 파라미터가 없습니다."
            }

            // manifest 경로와 무관하게 SDK가 요구하는 파일명으로 준비.
            val stagedKeys = File(isolatedRoot, "source-keys").apply { mkdirs() }
            val stagedZkir = File(isolatedRoot, "source-zkir").apply { mkdirs() }
            proverFile.copyTo(File(stagedKeys, "${circuitName}.prover"), overwrite = true)
            verifierFile.copyTo(File(stagedKeys, "${circuitName}.verifier"), overwrite = true)
            zkirFile.copyTo(File(stagedZkir, "${circuitName}.bzkir"), overwrite = true)

            keyManager.installCircuitKeysForProving(
                listOf(circuitName), stagedKeys, stagedZkir, true
            )
            require(keyManager.hasProvableCircuitKeys(listOf(circuitName))) {
                "증명용 회로 키 설치 실패"
            }
            log("PASS 격리된 증명 키 준비")

            val coinKey = coinHex.chunked(2)
                .map { it.toInt(16).toByte() }.toByteArray()

            stage = "execute"
            log("EXECUTE $contractName/$circuitName 새 QuickJS 실행 중…")
            val executeStart = SystemClock.elapsedRealtime()

            val result = runBlocking {
                CircuitExecutor(context.applicationContext).executeCircuit(
                    contractJs = js,
                    contractAddress = address,
                    circuitName = circuitName,
                    circuitArgs = argumentExpressions,
                    witnesses = witnessProviders,
                    initialPrivateState = "{}",
                    coinPublicKey = coinKey,
                    networkId = "undeployed",
                    blockTimeSecs = env.getLong("blockTimeSecs"),
                    constructorArgs = emptyList()
                )
            }

            val executeMs = SystemClock.elapsedRealtime() - executeStart
            if (test.getJSONObject("expect").getString("outcome") == "reject") {
                stage = "pc-upload-verify"
                NightPortUpload.sendObservation(sessionBase, folder, index,
                    JSONObject().put("outcome", "success").put("stage", "execute"), log)
                return
            }
            require(result.unprovenTxHex.isNotBlank()) {
                "미증명 트랜잭션이 비어 있습니다."
            }

            File(folder, "unproven.tx.hex").writeText(result.unprovenTxHex)
            File(folder, "tx-params.json").writeText(result.txParamsJson)
            if(scenario!=null)File(folder,"scenario-ledger.json").writeText(checkNotNull(scenario.ledger).toString())
            scenario?.scenarioState?.let { File(folder,"scenario-state.json").writeText(it.toString()) }
            log("PASS 회로 실행 및 미증명 트랜잭션 구성: ${executeMs}ms")

            stage = "prove"
            log("PROVE 폰의 네이티브 prover 실행 중…")
            val proveStart = SystemClock.elapsedRealtime()

            val proven = runBlocking {
                LocalProofProvider(keyManager).prove(result.unprovenTxHex)
            }

            val proveMs = SystemClock.elapsedRealtime() - proveStart
            File(folder, "prover-result.txt").writeText(proven)

            // 에러 JSON 등을 증명 성공으로 취급하지 않음.
            val hex = proven.trim().removePrefix("0x")
            require(
                hex.isNotEmpty() && hex.length % 2 == 0 &&
                    Regex("[0-9a-fA-F]+").matches(hex)
            ) {
                "prover 반환값이 예상한 트랜잭션 hex가 아닙니다. prover-result.txt 확인 필요"
            }

            File(folder, "proven.tx.hex").writeText(hex)

            val report = JSONObject()
                .put("stage", "prove-returned")
                .put("runnerVersion", "bundle-runner/6")
                .put("contractName", contractName)
                .put("circuitId", circuitName)
                .put("executeMs", executeMs)
                .put("proveMs", proveMs)
                .put("provenTransactionBytes", hex.length / 2)
                .put("independentlyVerified", false)
                .put("submitted", false)

            File(folder, "local-result.json").writeText(report.toString(2))

            log("PASS 로컬 prover 반환: ${proveMs}ms")
            log("증명 포함 트랜잭션: ${hex.length / 2} bytes")
            log("저장: proven.tx.hex / local-result.json")
            stage = "pc-upload-verify"
            NightPortUpload.send(sessionBase, folder, index, hex, report, log, filesRoot)
            scenario?.commit()
        } catch (e: Exception) {
            // 합성 counter 전용 진단. 원문 전체는 화면 대신 로그 파일에 저장.
            File(folder, "runner-error.txt").writeText(
                "stage=$stage\n${e.stackTraceToString()}"
            )
            if (stage in listOf("compatibility", "load", "keys", "execute", "prove")) {
                try {
                    val observation=NightPortOutcome.observe(stage,e)
                    scenario?.scenarioState?.let { observation.put("scenarioState",it).put("ledger",checkNotNull(scenario.ledger)) }
                    NightPortUpload.sendObservation(sessionBase, folder, index, observation, log)
                    if(scenario!=null && index.getJSONObject("scenario").getString("mode")=="sequential-v2") {
                        val receipt=JSONObject(File(folder,"pc-test-result.json").readText())
                        require(receipt.getString("status")=="PASS" &&
                            receipt.getJSONObject("executionComparison").getString("status")=="MATCH" &&
                            checkNotNull(scenario.scenarioState).getJSONObject("rollback").getBoolean("restored")) { "Rollback was not accepted by PC" }
                        scenario.commit()
                        log("PASS rollback: public and private state restored; PC comparison MATCH")
                    }
                    log("상세 원인: runner-error.txt")
                    return
                } catch (uploadError: Exception) {
                    log("FAIL 결과 전송: " + uploadError.javaClass.simpleName + ". 원래 오류는 runner-error.txt에 보관했습니다.")
                }
            }
            log("FAIL 단계=$stage / ${e.javaClass.simpleName}")
            if (e.message != null) {
                log(e.message ?: "입력 또는 결과 검사 실패")
            }
            log("상세 원인: runner-error.txt")
        }
    }

    private fun hash(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { source ->
            val buffer = ByteArray(65536)
            while (true) {
                val n = source.read(buffer)
                if (n < 0) break
                digest.update(buffer, 0, n)
            }
        }
        return digest.digest().joinToString("") {
            "%02x".format(it.toInt() and 255)
        }
    }
}