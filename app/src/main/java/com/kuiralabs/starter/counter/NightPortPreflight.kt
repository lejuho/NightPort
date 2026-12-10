package com.kuiralabs.starter.counter

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URI
import java.security.MessageDigest

object NightPortPreflight {
    fun check(context: Context, folder: File, index: JSONObject, base: String, log: (String) -> Unit) {
        NightPortNetwork.session(base)
        // Check packaged bridge assets exist before declaring the pinned bridge profile.
        for (asset in listOf("merkle-bridge.js", "hash-bridge.js", "bytes-bridge.js", "scenario-v2.js")) {
            context.assets.open("nightport/$asset").use { require(it.read() >= 0) { "Missing bridge asset: $asset" } }
        }
        val hash = MessageDigest.getInstance("SHA-256").digest(File(folder,"bundle-index.json").readBytes())
            .joinToString("") { "%02x".format(it.toInt() and 255) }
        val capabilities = JSONObject().put("schema",1).put("features",JSONArray(listOf(
            "typed-values-v1", "compact-bridges-alpha05-v1", "suite-v1", "sequential-v1", "sequential-v2",
            "portable-witness-v1", "assertions-v1", "typed-initialization-v1")))
            .put("compatibility",JSONObject().put("compactc","0.31.0").put("compactRuntime","0.16.0").put("kuira","0.1.0-alpha05"))
        val bytes = JSONObject().put("bundleHash",hash).put("capabilities",capabilities)
            .put("measurement",NightPortMeasurement.capture(context)).toString().toByteArray(Charsets.UTF_8)
        val connection = URI("$base/preflight").toURL().openConnection() as HttpURLConnection
        NightPortNetwork.configure(connection)
        connection.connectTimeout=10000; connection.readTimeout=15000
        try {
            connection.requestMethod="POST"; connection.doOutput=true
            connection.setRequestProperty("Content-Type","application/json"); connection.setFixedLengthStreamingMode(bytes.size)
            connection.outputStream.use { it.write(bytes) }
            val code=connection.responseCode
            require(code==200) { "PREFLIGHT HTTP $code: update/restart the PC server and scan a new QR" }
            val raw=connection.inputStream.use { input ->
                val output=java.io.ByteArrayOutputStream(); val buffer=ByteArray(4096)
                while(true){val n=input.read(buffer);if(n<0)break;require(output.size()+n<=65536);output.write(buffer,0,n)}
                output.toString("UTF-8")
            }
            val result=JSONObject(raw)
            require(result.getInt("schema")==1 && result.getString("bundleHash")==hash) { "PREFLIGHT response mismatch" }
            File(folder,"device-preflight.json").writeText(result.toString(2))
            require(result.getString("status")=="READY_FOR_EXECUTION") {
                "PREFLIGHT BLOCKED: " + result.getJSONArray("errors").toString()
            }
            log("PREFLIGHT READY: declared APK capabilities match this bundle; execution/proofs not checked yet")
        } finally { connection.disconnect() }
    }
}
