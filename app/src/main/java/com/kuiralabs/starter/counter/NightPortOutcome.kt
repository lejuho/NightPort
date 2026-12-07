package com.kuiralabs.starter.counter

import org.json.JSONObject

object NightPortOutcome {
    fun validate(expect: JSONObject) {
        val outcome = expect.getString("outcome")
        require(outcome == "prove" || outcome == "reject")
        if (outcome == "reject") {
            require(expect.getString("stage") == "execute")
            require(Regex("NIGHTPORT_[A-Z0-9_]{1,80}").matches(expect.getString("code")))
        }
    }
    fun observe(stage: String, error: Exception): JSONObject {
        // 부분 문자열만 보고 성공시키지 않습니다. 실제 assertion 메시지 한 줄만 추출합니다.
        val message = error.message ?: ""
        val codes = Regex("(?m)failed assert: (NIGHTPORT_[A-Z0-9_]{1,80})[ \\t]*\\r?$")
            .findAll(message).map { it.groupValues[1] }.toList()
        val code = if (stage == "execute" && error.javaClass.simpleName == "CircuitExecutionException" && codes.size == 1) codes.single() else null
        return JSONObject().put("outcome", "error").put("stage", stage)
            .put("errorType", error.javaClass.simpleName)
            .put("errorCode", code ?: JSONObject.NULL)
    }
}
