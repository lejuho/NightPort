package com.kuiralabs.starter.counter

import org.json.JSONObject
import java.math.BigInteger

// Only typed data is accepted. Never evaluate user-provided JavaScript strings.
object NightPortArguments {
    private fun fields(x: JSONObject, names: List<String>) {
        require(x.length() == names.size && names.all { x.has(it) }) { "입력 필드 불일치" }
    }
    private fun safeName(name: String) = Regex("[A-Za-z_][A-Za-z0-9_]{0,63}").matches(name) && name !in listOf("__proto__", "constructor", "prototype")
    fun arguments(test: JSONObject): List<String> {
        val args = test.getJSONArray("args")
        require(args.length() <= 16)
        var nodes = 0
        fun expression(x: JSONObject, depth: Int): String {
            require(depth <= 8 && ++nodes <= 256) { "입력 깊이/노드 제한 초과" }
            return when (x.getString("kind")) {
                "string" -> {
                    fields(x, listOf("kind", "value"))
                    val v = x.get("value")
                    require(v is String) { "String value required" }
                    var i = 0
                    while (i < v.length) {
                        val c = v[i++]
                        if (Character.isHighSurrogate(c)) {
                            require(i < v.length && Character.isLowSurrogate(v[i])) { "Invalid Unicode surrogate" }
                            i++
                        } else require(!Character.isLowSurrogate(c)) { "Invalid Unicode surrogate" }
                    }
                    require(v.toByteArray(Charsets.UTF_8).size <= 4096) { "String exceeds 4096 UTF-8 bytes" }
                    JSONObject.quote(v).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
                }
                "field" -> {
                    fields(x, listOf("kind", "value"))
                    val v = x.get("value")
                    require(v is String && v.length <= 77 && Regex("0|[1-9][0-9]*").matches(v))
                    require(BigInteger(v) <= BigInteger("52435875175126190479447740508185965837690552500527637822603658699938581184512"))
                    v + "n"
                }
                "uint64" -> {
                    fields(x, listOf("kind", "value"))
                    val v = x.get("value")
                    require(v is String && v.length <= 20 && Regex("0|[1-9][0-9]*").matches(v))
                    require(BigInteger(v) < BigInteger.ONE.shiftLeft(64))
                    v + "n"
                }
                "boolean" -> {
                    fields(x, listOf("kind", "value"))
                    val v = x.get("value")
                    require(v is Boolean) { "Boolean 값 필요" }
                    v.toString()
                }
                "bytes" -> {
                    fields(x, listOf("kind", "hex"))
                    val h = x.get("hex")
                    require(h is String && h.length <= 8192 && Regex("(?:[0-9a-fA-F]{2})*").matches(h))
                    "new Uint8Array([" + h.chunked(2).joinToString(",") { it.toInt(16).toString() } + "])"
                }
                "array" -> {
                    fields(x, listOf("kind", "items"))
                    val items = x.getJSONArray("items")
                    require(items.length() <= 64)
                    (0 until items.length()).joinToString(",", "[", "]") { expression(items.getJSONObject(it), depth + 1) }
                }
                "struct" -> {
                    fields(x, listOf("kind", "fields"))
                    val values = x.getJSONObject("fields")
                    require(values.length() <= 32)
                    values.keys().asSequence().toList().sorted().joinToString(",", "({", "})") { name ->
                        require(safeName(name)) { "잘못된 구조체 필드명" }
                        JSONObject.quote(name) + ":" + expression(values.getJSONObject(name), depth + 1)
                    }
                }
                else -> error("지원하지 않는 인자 kind")
            }
        }
        return (0 until args.length()).map { expression(args.getJSONObject(it), 0) }
    }
}
