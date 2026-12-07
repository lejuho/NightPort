package com.kuiralabs.starter.counter

import org.json.JSONObject

object NightPortCircuits {
    fun selected(index: JSONObject): JSONObject {
        val circuits = index.getJSONObject("contract").getJSONArray("circuits")
        val cases = index.getJSONArray("cases")
        require(circuits.length() in 1..16 && cases.length() == 1) { "1..16 circuits and one case required" }
        val wanted = cases.getJSONObject(0).getString("circuit")
        val names = mutableSetOf<String>()
        var selected: JSONObject? = null
        for (i in 0 until circuits.length()) {
            val c = circuits.getJSONObject(i)
            val name = c.getString("name")
            require(Regex("[A-Za-z_][A-Za-z0-9_]{0,63}").matches(name) && name !in listOf("__proto__", "constructor", "prototype"))
            require(names.add(name)) { "Duplicate circuit name" }
            if (name == wanted) selected = c
        }
        return requireNotNull(selected) { "Unknown case circuit: $wanted" }
    }
}
