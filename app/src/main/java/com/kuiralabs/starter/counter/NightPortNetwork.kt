package com.kuiralabs.starter.counter

import java.net.URI
import java.net.HttpURLConnection

/** USB loopback or explicit HTTPS session; redirects never carry session tokens elsewhere. */
object NightPortNetwork {
    fun session(base: String): URI {
        val uri = URI(base)
        val portOk = uri.port == -1 || uri.port in 1..65535
        val host = uri.host ?: ""
        val secure = uri.scheme == "https" && host.isNotEmpty() && portOk
        val usb = uri.scheme == "http" && host == "127.0.0.1" && uri.port in 1..65535
        require((secure || usb) && uri.rawUserInfo == null && uri.rawQuery == null &&
            uri.rawFragment == null && Regex("/s/[0-9a-fA-F]{64}").matches(uri.rawPath ?: "")) {
            "HTTPS 또는 USB localhost 세션 주소가 필요합니다."
        }
        return uri
    }
    fun child(base: String, childPath: String): String {
        val uri = session(base)
        require(Regex("/s/[0-9a-fA-F]{64}").matches(childPath))
        return "${uri.scheme}://${uri.rawAuthority}$childPath"
    }
    fun configure(connection: HttpURLConnection) {
        connection.instanceFollowRedirects = false
        connection.setRequestProperty("ngrok-skip-browser-warning", "true")
    }
}
