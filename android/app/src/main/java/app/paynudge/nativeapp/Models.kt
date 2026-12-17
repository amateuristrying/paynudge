package app.paynudge.nativeapp

import org.json.JSONObject
import org.json.JSONArray
import java.time.*
import java.util.Locale
import java.math.BigDecimal

fun json(vararg fields:Pair<String,Any?>) = JSONObject().apply {
    fields.forEach { (key,value) -> if(value!=null) put(key,value) }
}
fun JSONObject.s(k:String, fallback:String="") = if(isNull(k)) fallback else optString(k,fallback)
fun JSONObject.rows(k:String):List<JSONObject>{
    val list=optJSONArray(k) ?: return emptyList()
    return List(list.length()){list.getJSONObject(it)}
}
fun price(value:Long,currency:String) = currency+" "+String.format(Locale.US,"%,.2f",BigDecimal.valueOf(value,2))
fun amounts(items:List<JSONObject>):String = items.groupBy{it.s("currency")}.map{(code,group)->
    price(group.sumOf{it.optLong("amount")},code)
}.joinToString("  ·  ").ifEmpty{"0.00"}
fun JSONObject.status(day:String):String = when{
    s("state")!="Open" -> s("state")
    s("due")<day -> "Overdue"
    s("due")==day -> "Due"
    else -> "Upcoming"
}
class Workspace(val data:JSONObject){
    val clients=data.rows("clients")
    val invoices=data.rows("invoices")
    val stages=data.rows("reminders").sortedBy{it.optInt("offset")}
    val events=data.rows("activity")
    val pro=data.s("plan")=="Pro"
    val day:String get()=LocalDate.now(ZoneId.of(data.s("zone","UTC"))).toString()
    fun client(i:JSONObject?)=clients.find{it.s("id")==i?.s("client")}
    fun preview(text:String):String{
        val i=invoices.firstOrNull()
        val tokens=mapOf("client" to (client(i)?.s("name")?:"Sam"), "amount" to (i?.let{price(it.optLong("amount"),it.s("currency"))}?:"USD 250.00"),
            "invoice" to (i?.s("number")?:"INV-01"),"due" to (i?.s("due")?:day),"sender" to data.s("sender"),"instructions" to data.s("instructions"))
        return Regex("[{][{]([a-z]+)[}][}]").replace(text){tokens[it.groupValues[1]]?:it.value}
    }
}
