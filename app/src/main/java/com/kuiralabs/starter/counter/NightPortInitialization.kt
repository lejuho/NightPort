package com.kuiralabs.starter.counter

import org.json.JSONArray
import org.json.JSONObject

/** Converts validated typed JSON to expressions; no user-supplied JS is evaluated. */
object NightPortInitialization {
    fun wrap(source: String, environment: JSONObject): String {
        val args = NightPortArguments.arguments(JSONObject().put("args", environment.getJSONArray("constructorArgs"))).joinToString(",")
        val raw = environment.get("initialPrivateState")
        val state = if (raw is String) {
            require(raw.trim() == "{}") { "Raw JavaScript private state is unsupported" }
            "({})"
        } else {
            require(raw is JSONObject && raw.getString("kind") == "struct") { "Initial private state must be a typed struct" }
            NightPortArguments.arguments(JSONObject().put("args", JSONArray().put(raw))).single()
        }
        // Run before the scenario adapter. Subsequent scenario steps restore their
        // accepted public/private checkpoint after this fresh constructor completes.
        return source + "\n" + """
          ;Contract=class extends Contract {
            initialState(context){
              context.initialPrivateState=$state;
              return super.initialState(context,...[$args]);
            }
          };
        """.trimIndent()
    }
}
