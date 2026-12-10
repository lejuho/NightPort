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
    private fun typedExpression(spec: JSONObject): String {
        require(spec.length()==2 && spec.has("value"))
        return NightPortArguments.arguments(JSONObject().put("args",org.json.JSONArray().put(spec.getJSONObject("value")))).single()
    }
    private fun validateModule(spec: JSONObject) {
        require(spec.length()==2 && spec.getString("kind")=="module") { "Invalid module witness" }
        val name=spec.getString("export")
        require(Regex("[A-Za-z_][A-Za-z0-9_]{0,63}").matches(name) && name !in listOf("__proto__","constructor","prototype") && !name.startsWith("__nightport_")) { "Invalid module export" }
    }
    fun wrapTyped(source: String, test: JSONObject): String {
        val specs=test.getJSONObject("witnesses")
        require(specs.length()<=16)
        val entries=specs.keys().asSequence().toList().sorted().mapNotNull { name ->
            require(Regex("[A-Za-z_][A-Za-z0-9_]{0,63}").matches(name) && name !in listOf("__proto__","prototype","constructor","__nightport_capture","__nightport_crypto"))
            val spec=specs.getJSONObject(name)
            if(spec.getString("kind")=="module") {
                validateModule(spec)
                JSONObject.quote(name)+":function(ctx,...args){return globalThis.__nightportInvokeModuleWitness("+JSONObject.quote(spec.getString("export"))+",ctx,args); }"
            } else if(spec.getString("kind")!="typed") null else
                JSONObject.quote(name)+":function(ctx){return [ctx.privateState,"+typedExpression(spec)+"]; }"
        }
        if(entries.isEmpty())return source
        // Values, not arbitrary witness code. Fresh objects on every invocation.
        return source+"\n;Contract = class extends Contract { constructor(w) { super(Object.assign({},w,{"+entries.joinToString(",")+"})); } };\n"
    }
    fun witnesses(test: JSONObject): Map<String, WitnessProvider> {
        val source = test.getJSONObject("witnesses")
        require(source.length() <= 16)
        val result = mutableMapOf<String, WitnessProvider>()
        val names = source.keys()
        while (names.hasNext()) {
            val name = names.next()
            require(Regex("[A-Za-z_][A-Za-z0-9_]{0,63}").matches(name) && name !in listOf("__proto__", "constructor", "prototype"))
            val spec = source.getJSONObject(name)
            if(spec.getString("kind")=="module") {
                require(!name.startsWith("__nightport_")) { "Reserved witness name" }
                validateModule(spec)
                continue
            }
            if(spec.getString("kind")=="typed") {
                typedExpression(spec) // validate, then supply inside QuickJS
                continue
            }
            if(spec.getString("kind")=="counter-uint8") {
                require(spec.length()==2)
                val field=spec.getString("field")
                require(Regex("[A-Za-z_][A-Za-z0-9_]{0,63}").matches(field) && field !in listOf("__proto__","constructor","prototype","__nightport_capture","__nightport_crypto"))
                result[name]=object : WitnessProvider {
                    override fun provide(privateStateJson: Any?): WitnessResult {
                        require(privateStateJson is String) { "Private state must be JSON" }
                        val state=JSONObject(privateStateJson)
                        val previous=if(state.has(field)) decimal(state.get(field),8).toInt() else 0
                        require(previous<255) { "Private counter overflow" }
                        val next=previous+1
                        state.put(field,next.toString())
                        // Kuira alpha05 uses a pipe-delimited return protocol.
                        require(!state.toString().contains('|')) { "Unsupported pipe in private state" }
                        return WitnessResult(state.toString(),byteArrayOf(next.toByte()),WitnessKind.BYTES)
                    }
                }
                continue
            }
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
