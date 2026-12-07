package com.kuiralabs.starter.counter

import com.midnight.kuira.core.compact.WitnessKind
import com.midnight.kuira.core.compact.WitnessProvider
import com.midnight.kuira.core.compact.WitnessResult
import org.json.JSONObject
import java.math.BigInteger

object NightPortInputs {
    private fun decimal(value: Any, bits: Int): String {
        require(value is String && value.length <= 20 && Regex("0|[1-9][0-9]*").matches(value)) {
            "정수는 부호 없는 10진 문자열로 지정하세요."
        }
        require(BigInteger(value) < BigInteger.ONE.shiftLeft(bits)) { "Uint<$bits> 범위 초과" }
        return value
    }
    fun arguments(test: JSONObject): List<String> = NightPortArguments.arguments(test)
    fun witnesses(test: JSONObject): Map<String, WitnessProvider> {
        val source = test.getJSONObject("witnesses")
        require(source.length() <= 16)
        val result = mutableMapOf<String, WitnessProvider>()
        val names = source.keys()
        while (names.hasNext()) {
            val name = names.next()
            require(Regex("[A-Za-z_][A-Za-z0-9_]{0,63}").matches(name) && name !in listOf("__proto__", "constructor", "prototype"))
            val spec = source.getJSONObject(name)
            require(spec.getString("kind") == "uint8") { "지원 witness 반환 타입: uint8" }
            val value = decimal(spec.get("value"), 8).toInt()
            result[name] = object : WitnessProvider {
                override fun provide(privateStateJson: Any?): WitnessResult {
                    // null은 기존 private state 유지. SDK가 data를 지우므로 호출마다 새 배열을 만듭니다.
                    return WitnessResult(null, byteArrayOf(value.toByte()), WitnessKind.BYTES)
                }
            }
        }
        return result
    }
}
