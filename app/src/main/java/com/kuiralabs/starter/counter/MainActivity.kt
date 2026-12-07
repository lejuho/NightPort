package com.kuiralabs.starter.counter

import android.app.Activity
import android.os.Bundle
import android.graphics.Typeface
import android.widget.*
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URI
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var input: EditText
    private lateinit var runButton: Button
    private lateinit var output: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 48, 32, 24)
        }

        root.addView(TextView(this).apply {
            text = "NightPort"
            textSize = 28f
            setTypeface(null, Typeface.BOLD)
        })

        root.addView(TextView(this).apply {
            text = "QR 번들 / 폰 증명 생성\nPC 독립 검증 결과 확인"
            textSize = 15f
            setPadding(0, 16, 0, 16)
        })

        input = EditText(this).apply {
            hint = "http://127.0.0.1:8787/s/토큰/bundle\n또는 QR의 JSON 전체"
            minLines = 3
            maxLines = 6
            setSingleLine(false)
            setText(intent.getStringExtra("session") ?: "")
        }
        root.addView(input)

        root.addView(Button(this).apply {
            text = "QR 스캔"
            setOnClickListener {
                if (!runButton.isEnabled) {
                    Toast.makeText(
                        this@MainActivity,
                        "현재 다운로드가 끝난 뒤 스캔하세요.",
                        Toast.LENGTH_SHORT
                    ).show()
                    return@setOnClickListener
                }

                val scanButton = this
                scanButton.isEnabled = false

                val options =
                    com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions.Builder()
                        .setBarcodeFormats(
                            com.google.mlkit.vision.barcode.common.Barcode.FORMAT_QR_CODE
                        )
                        .build()

                com.google.mlkit.vision.codescanner.GmsBarcodeScanning.getClient(
                    this@MainActivity, options
                ).startScan()
                    .addOnSuccessListener { barcode ->
                        if (!isDestroyed) {
                            val payload = barcode.rawValue
                            if (payload.isNullOrBlank()) {
                                log("QR에서 세션 정보를 읽지 못했습니다.")
                            } else {
                                input.setText(payload)
                                startCheck()
                            }
                        }
                    }
                    .addOnCanceledListener {
                        if (!isDestroyed) log("QR 스캔을 취소했습니다.")
                    }
                    .addOnFailureListener {
                        if (!isDestroyed) {
                            log("QR 스캐너 실행 실패: Google Play services 및 인터넷 연결을 확인하세요.")
                        }
                    }
                    .addOnCompleteListener {
                        if (!isDestroyed) scanButton.isEnabled = true
                    }
            }
        })

        runButton = Button(this).apply {
            text = "다운로드 및 해시 검사"
            setOnClickListener { startCheck() }
        }
        root.addView(runButton)

        output = TextView(this).apply {
            text = "새 서버 세션 주소를 입력하세요."
            textSize = 14f
            typeface = Typeface.MONOSPACE
            setTextIsSelectable(true)
        }

        root.addView(ScrollView(this).apply {
            addView(output)
        }, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ))

        setContentView(root)
    }

    private fun log(message: String) {
        runOnUiThread {
            if (!isDestroyed) output.append("$message\n")
        }
    }

    private fun startCheck() {
        val supplied = input.text.toString().trim()
        if (supplied.isEmpty()) {
            input.error = "주소 또는 세션 JSON을 입력하세요."
            return
        }

        runButton.isEnabled = false
        output.text = ""

        worker.execute {
            try {
                checkBundle(supplied)
            } catch (e: Exception) {
                // 예외에 세션 토큰이 포함된 URL이 들어가지 않도록 그대로 출력하지 않음.
                val reason = if (e is LabError) e.message
                    else "${e.javaClass.simpleName}: 연결 또는 파일 처리 실패"
                log("FAIL: $reason")
            } finally {
                runOnUiThread {
                    if (!isDestroyed) runButton.isEnabled = true
                }
            }
        }
    }

    private class LabError(message: String) : Exception(message)

    private fun ensure(ok: Boolean, message: String) {
        if (!ok) throw LabError(message)
    }

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes)
            .joinToString("") { "%02x".format(it.toInt() and 255) }

    private fun open(url: String): HttpURLConnection {
        val connection = URI(url).toURL().openConnection() as HttpURLConnection
        connection.connectTimeout = 10_000
        connection.readTimeout = 30_000
        connection.instanceFollowRedirects = false
        connection.requestMethod = "GET"
        return connection
    }

    private fun download(url: String, file: File, limit: Long): Long {
        val connection = open(url)
        try {
            val status = connection.responseCode
            ensure(status == 200, when (status) {
                401 -> "HTTP 401: 세션 주소 또는 토큰을 확인하세요."
                410 -> "HTTP 410: 세션이 만료됐습니다. 서버를 다시 실행하세요."
                else -> "HTTP $status: 다운로드 실패"
            })

            var count = 0L
            connection.inputStream.use { source ->
                file.outputStream().use { target ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        if (Thread.currentThread().isInterrupted) {
                            throw LabError("다운로드가 취소됐습니다.")
                        }
                        val n = source.read(buffer)
                        if (n < 0) break
                        count += n
                        ensure(count <= limit, "파일이 허용 크기를 초과했습니다.")
                        target.write(buffer, 0, n)
                    }
                }
            }
            return count
        } finally {
            connection.disconnect()
        }
    }

    private fun fileHash(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { source ->
            val buffer = ByteArray(64 * 1024)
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

    private fun checkBundle(supplied: String) {
        val session = if (supplied.startsWith("{")) JSONObject(supplied) else null

        if (session != null) {
            ensure(
                session.getString("protocol") == "midnight-mobile-test/2",
                "지원하지 않는 세션 프로토콜입니다."
            )
            ensure(
                session.getLong("expiresAt") > System.currentTimeMillis(),
                "세션이 만료됐습니다."
            )
        }

        val rawBase = session?.getString("base") ?: supplied
        val base = rawBase.trim().trimEnd('/').removeSuffix("/bundle")
        val uri = URI(base)

        // 첫 버전은 USB reverse 경로만 지원.
        ensure(
            uri.scheme == "http" &&
                uri.host == "127.0.0.1" &&
                uri.port in 1..65535 &&
                uri.rawQuery == null &&
                uri.rawFragment == null &&
                uri.rawUserInfo == null &&
                Regex("/s/[0-9a-fA-F]{64}").matches(uri.rawPath ?: ""),
            "USB용 http://127.0.0.1:포트/s/전체토큰 주소를 입력하세요."
        )

        val expectedHash = session?.getString("bundleHash")
        if (expectedHash != null) {
            ensure(
                Regex("[0-9a-fA-F]{64}").matches(expectedHash),
                "세션의 bundleHash 형식이 잘못됐습니다."
            )
        }

        val folder = File(cacheDir, "nightport/${UUID.randomUUID()}")
        ensure(folder.mkdirs(), "임시 폴더 생성 실패")
        var complete = false

        try {
            log("번들 색인 다운로드 중…")
            val indexFile = File(folder, "bundle-index.json")
            download("$base/bundle", indexFile, 2L * 1024 * 1024)
            val bytes = indexFile.readBytes()
            val actualHash = sha256(bytes)

            if (expectedHash != null) {
                ensure(
                    actualHash.equals(expectedHash, ignoreCase = true),
                    "번들 색인 SHA-256 불일치"
                )
                log("PASS 세션의 번들 해시와 일치")
            } else {
                log("참고: URL만 입력하여 외부 기준 번들 해시 대조는 생략")
            }

            val index = JSONObject(String(bytes, Charsets.UTF_8))
            ensure(
                index.getString("protocol") == "midnight-mobile-test/2" &&
                    index.getInt("schema") == 2,
                "지원하지 않는 번들 형식입니다."
            )

            val compatibility = index.getJSONObject("compatibility")
            log("Compact: ${compatibility.optString("compactc")}")
            log("Runtime: ${compatibility.optString("compactRuntime")}")
            log("Kuira: ${compatibility.optString("kuira")}")
            log("버전 문자열은 표시만 하며 실행 호환성은 검증하지 않습니다.")

            val files = index.getJSONArray("files")
            ensure(files.length() in 1..1000, "파일 개수가 허용 범위를 벗어났습니다.")

            val paths = HashSet<String>()
            var total = 0L
            val artifactDir = File(folder, "files")
            ensure(artifactDir.mkdirs(), "파일 폴더 생성 실패")

            for (i in 0 until files.length()) {
                val item = files.getJSONObject(i)
                val relative = item.getString("path")

                ensure(
                    relative.isNotBlank() &&
                        !relative.startsWith("/") &&
                        !relative.contains("\\") &&
                        !relative.contains(":") &&
                        relative.none { it.code < 32 } &&
                        relative.split("/").none {
                            it.isEmpty() || it == "." || it == ".."
                        },
                    "안전하지 않은 파일 경로"
                )
                ensure(paths.add(relative), "중복 파일 경로")

                val size = item.getLong("bytes")
                ensure(size in 0..(128L * 1024 * 1024), "개별 파일 크기 제한 초과")
                total += size
                ensure(total <= 512L * 1024 * 1024, "번들 전체 크기 제한 초과")

                val expected = item.getString("sha256")
                ensure(
                    Regex("[0-9a-fA-F]{64}").matches(expected),
                    "파일 해시 형식 오류"
                )

                val destination = File(artifactDir, relative).canonicalFile
                ensure(
                    destination.path.startsWith(
                        artifactDir.canonicalPath + File.separator
                    ),
                    "파일 저장 경로가 번들 폴더를 벗어났습니다."
                )
                ensure(
                    destination.parentFile!!.isDirectory ||
                        destination.parentFile!!.mkdirs(),
                    "하위 폴더 생성 실패"
                )

                val encodedPath = URI(null, null, "/$relative", null)
                    .rawPath.removePrefix("/")
                val received = download(
                    "$base/files/$encodedPath", destination, size
                )

                ensure(received == size, "파일 크기 불일치: $relative")
                ensure(
                    fileHash(destination).equals(expected, ignoreCase = true),
                    "SHA-256 불일치: $relative"
                )
                log("PASS ${i + 1}/${files.length()}  $relative")
            }

            log("")
            log("다운로드·무결성 검사 완료")
            log("파일 ${files.length()}개 / $total bytes")
            log("테스트 케이스 ${index.getJSONArray("cases").length()}개")
            log("저장 위치: ${folder.absolutePath}")
            log("")
            complete = true
            NightPortRunner.run(applicationContext, folder, index, base) { message ->
                log(message)
            }
        } finally {
            // 검증 실패한 부분 다운로드만 폐기.
            if (!complete) folder.deleteRecursively()
        }
    }

    override fun onDestroy() {
        worker.shutdownNow()
        super.onDestroy()
    }
}
