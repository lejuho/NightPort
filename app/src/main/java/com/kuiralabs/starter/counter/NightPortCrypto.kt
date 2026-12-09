package com.kuiralabs.starter.counter

import android.content.Context
import com.midnight.kuira.core.compact.WitnessKind
import com.midnight.kuira.core.compact.WitnessProvider
import com.midnight.kuira.core.compact.WitnessResult
import org.json.JSONArray
import org.json.JSONObject

object NightPortCrypto {
    const val CALLBACK = "__nightport_crypto"
    private var tested = false
    private external fun nativeHash(request: String): String

    private fun compute(request: String): ByteArray {
        require(request.length <= 16384) { "Hash request too large" }
        val response=JSONObject(nativeHash(request))
        require(!response.has("error")) { "Native hash: " + response.optString("error") }
        val hex=response.getString("hex")
        require(Regex("[0-9a-f]{64}").matches(hex)) { "Invalid native hash result" }
        return hex.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
    }

    @Synchronized fun ensureReady(context: Context) {
        if(tested)return
        System.loadLibrary("nightport_hash")
        val text=context.assets.open("nightport/hash-vectors.json").bufferedReader().use { it.readText() }
        val rows=JSONArray(text)
        require(rows.length() >= 32) { "Hash self-test vectors missing" }
        for(i in 0 until rows.length()) {
            val row=rows.getJSONObject(i)
            val actual=compute(row.getJSONObject("request").toString()).joinToString("") { "%02x".format(it.toInt() and 255) }
            require(actual == row.getString("expected")) { "Phone native hash self-test failed: $i" }
        }
        tested=true
    }

    // SDK callback transport only. This does not supply a Compact witness and
    // never reads or changes the real private state.
    val provider=object:WitnessProvider {
        override fun provide(privateStateJson: Any?): WitnessResult {
            require(tested) { "Native hash self-test required" }
            require(privateStateJson is String) { "Hash request must be JSON" }
            return WitnessResult(null,compute(privateStateJson),WitnessKind.BYTES)
        }
    }
}
