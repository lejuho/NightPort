package com.kuiralabs.starter.counter

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.BatteryManager
import android.os.PowerManager
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import java.util.UUID

object NightPortMeasurement {
    private var cachedApk: JSONArray? = null
    @Synchronized private fun apk(context: Context): JSONArray {
        cachedApk?.let { return JSONArray(it.toString()) }
        val paths = listOf(context.applicationInfo.sourceDir) + (context.applicationInfo.splitSourceDirs?.toList() ?: emptyList())
        val hashes = paths.map { filename ->
            val digest = MessageDigest.getInstance("SHA-256")
            File(filename).inputStream().use { stream ->
                val buffer = ByteArray(65536)
                while (true) { val n = stream.read(buffer); if (n < 0) break; digest.update(buffer, 0, n) }
            }
            digest.digest().joinToString("") { "%02x".format(it.toInt() and 255) }
        }.sorted()
        return JSONArray(hashes).also { cachedApk = it }
    }
    fun capture(context: Context): JSONObject {
        val prefs = context.getSharedPreferences("nightport-measurement", Context.MODE_PRIVATE)
        val id = prefs.getString("installationId", null) ?: UUID.randomUUID().toString().also { prefs.edit().putString("installationId", it).apply() }
        val pkg = context.packageManager.getPackageInfo(context.packageName, 0)
        val battery = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return JSONObject().put("schema", 1).put("installationId", id)
            .put("manufacturer", Build.MANUFACTURER).put("model", Build.MODEL)
            .put("androidApi", Build.VERSION.SDK_INT).put("androidRelease", Build.VERSION.RELEASE)
            .put("osBuild", Build.FINGERPRINT).put("abis", JSONArray(Build.SUPPORTED_ABIS.toList()))
            .put("packageName", context.packageName).put("versionName", pkg.versionName ?: "")
            .put("versionCode", pkg.longVersionCode.toString()).put("apkSha256", apk(context))
            .put("runnerVersion", "bundle-runner/6").put("compactRuntime", "0.16.0").put("kuira", "0.1.0-alpha05")
            .put("runtimeSource", "app-pinned; not dynamically probed")
            .put("capturedAt", System.currentTimeMillis()).put("thermalStatus", power.currentThermalStatus)
            .put("powerSave", power.isPowerSaveMode)
            .put("batteryTemperatureTenthsC", battery?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1) ?: -1)
            .put("plugged", battery?.getIntExtra(BatteryManager.EXTRA_PLUGGED, -1) ?: -1)
    }
}
