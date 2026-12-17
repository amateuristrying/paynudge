package app.paynudge.nativeapp

import androidx.lifecycle.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import org.json.JSONObject
import java.io.IOException
import android.app.Application

data class SessionState(val w:Workspace?=null,val busy:Boolean=false,val message:String="",val offline:Boolean=false,val demo:Boolean=false)
class PayViewModel(app:Application):AndroidViewModel(app){
    private val repo=(app as PayApp).repository
    private val state=MutableStateFlow(SessionState(busy=true))
    val ui=state.asStateFlow()
    var server="http://127.0.0.1:4310"
    init {
        viewModelScope.launch{
            val auth=withContext(Dispatchers.IO){repo.session()}
            state.value=SessionState()
            if(auth!=null){server=auth.s("origin");request("load")}
        }
    }
    fun sample(){state.value=SessionState(w=repo.sample(),demo=true)}
    fun notifyUser(text:String){state.update{it.copy(message=text)}}
    fun request(op:String,p:JSONObject=json(),then:(JSONObject)->Unit={}){
        val old=state.value
        if(old.busy)return
        if(old.demo){
            if(op=="logout")state.value=SessionState()
            else notifyUser("Sample workspace is read-only. Connect to your server to save changes.")
            return
        }
        state.value=old.copy(busy=true,message="")
        viewModelScope.launch{
            try{
                val data=repo.call(server,op,p)
                state.value=when{
                    op=="logout"->SessionState()
                    data.has("invoices")->SessionState(Workspace(data))
                    else->old.copy(message="")
                }
                then(data)
            }catch(e:Exception){
                if(e is CancellationException)throw e
                val msg=when(e){
                    is IOException->"Unable to reach PayNudge. Check your connection and server URL."
                    is ApiError,is IllegalArgumentException->e.message?:"Invalid request."
                    else->"Unable to complete this action. Please retry."
                }
                state.value=when{
                    op=="logout"->SessionState(message="Signed out on this device.")
                    e is ApiError&&e.status==401->SessionState(message="Sign in again.")
                    op=="load"->SessionState(old.w?:withContext(Dispatchers.IO){repo.cache()},offline=true,message=msg)
                    else->old.copy(message=msg)
                }
            }
        }
    }
}
