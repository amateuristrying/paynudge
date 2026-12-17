package app.paynudge.nativeapp

import android.app.Application
import kotlinx.coroutines.*
import org.json.JSONObject
import java.time.*
import java.time.temporal.ChronoUnit

class PayApp:Application(){
    val repository by lazy { Repository(this,TokenVault(this),Api()) }
}
class Repository(private val app:Application,private val vault:TokenVault,private val api:Api){
    fun sample():Workspace{
        val data=JSONObject(app.resources.openRawResource(R.raw.sample).bufferedReader().use{it.readText()})
        val now=LocalDate.now()
        val delta=ChronoUnit.DAYS.between(LocalDate.parse(data.rows("invoices")[0].s("start")),now)
        data.rows("invoices").forEach{i->listOf("due","issue","paid","start").forEach{k->
            if(!i.isNull(k))i.put(k,LocalDate.parse(i.s(k)).plusDays(delta).toString())
        }}
        return Workspace(data)
    }
    fun session()=vault.read("session")?.let{JSONObject(it)}
    fun cache()=vault.read("cache")?.let{Workspace(JSONObject(it))}
    suspend fun call(server:String,op:String,p:JSONObject)=withContext(Dispatchers.IO){
        val auth=session()
        val guest=op in listOf("login","register","forgot","reset","verify","verifyRequest")
        val origin=if(guest) server else auth?.s("origin")?:throw ApiError(401,"Sign in to continue.")
        try{
            val result=api.request(origin,op,p,if(guest)null else auth?.s("token"))
            if(op=="login"||op=="register"){
                val token=result.getString("token")
                result.remove("token")
                vault.clear()
                vault.write("session",json("origin" to origin,"token" to token).toString())
            }
            if(result.has("invoices")){
                val copy=JSONObject(result.toString())
                copy.rows("invoices").forEach{it.remove("pdf")}
                runCatching{vault.write("cache",copy.toString())}
            }
            result
        } catch(e:ApiError){if(e.status==401)vault.clear();throw e}
        finally{if(op=="logout"||op=="reset"&&session()==null)vault.clear()}
    }
}
