package com.kuiralabs.starter.counter

import android.content.Context
import com.midnight.kuira.core.compact.WitnessProvider
import com.midnight.kuira.core.compact.WitnessResult
import com.midnight.kuira.core.compact.WitnessKind
import org.json.JSONObject
import java.io.File

class NightPortAssertions(private val folder: File) {
    companion object { const val CALLBACK = "__nightport_assertions" }
    private var captured = false
    val provider = object : WitnessProvider {
        override fun provide(privateStateJson: Any?): WitnessResult {
            check(!captured) { "Duplicate assertion capture" }
            val data = JSONObject(privateStateJson as String)
            File(folder, "assertion-observations.json").writeText(data.toString())
            captured = true
            return WitnessResult(null, byteArrayOf(0), WitnessKind.BYTES)
        }
    }
    fun wrap(context: Context, source: String, test: JSONObject): String {
        val asset = context.assets.open("nightport/assertion-values.js").bufferedReader().use { it.readText() }
        val selected = JSONObject.quote(test.getString("circuit"))
        val expect = test.getJSONObject("expect").toString()
        return source + "\n" + asset + "\n" + """
          ;(function(){
            const Base=Contract;
            Contract=class extends Base {
              constructor(w){
                super(w);
                const run=this.impureCircuits[$selected];
                this.impureCircuits[$selected]=(ctx,...args)=>{
                  const r=run(ctx,...args);
                  const expected=$expect;
                  const observed=globalThis.__nightportCollectAssertions(expected,r.result,expected.ledger?ledger(r.context.currentQueryContext.state):{});
                  w.__nightport_assertions({privateState:observed});
                  return r;
                };
              }
            };
          })();
        """.trimIndent()
    }
}
