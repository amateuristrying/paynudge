package app.paynudge.nativeapp

import java.net.*
import org.json.JSONObject

class ApiError(val status:Int,message:String):Exception(message)
class Api {
    fun request(endpoint:String,operation:String,payload:JSONObject,session:String?):JSONObject{
        val url=URI(endpoint.trimEnd('/'))
        require((url.scheme=="https"||url.scheme=="http"&&url.host=="127.0.0.1")&&url.host!=null&&url.userInfo==null&&url.query==null&&url.fragment==null&&url.path.isNullOrEmpty()){
            "Enter the HTTPS origin of your PayNudge server."
        }
        val con=URL(url.toString()+"/api/"+operation).openConnection() as HttpURLConnection
        try{
            con.requestMethod="POST"
            con.doOutput=true
            con.instanceFollowRedirects=false
            con.connectTimeout=10000
            con.readTimeout=25000
            con.setRequestProperty("Content-Type","application/json")
            con.setRequestProperty("X-PayNudge-Client","android")
            if(session!=null)con.setRequestProperty("Authorization","Bearer "+session)
            con.outputStream.use{it.write(payload.toString().toByteArray())}
            val code=con.responseCode
            val data=(if(code in 200..299) con.inputStream else con.errorStream)?.bufferedReader()?.use{it.readText()}
            val result=runCatching{JSONObject(data?:"")}.getOrNull()?:throw ApiError(code,"Invalid response. Check your server address.")
            if(code !in 200..299)throw ApiError(code,result.s("error","Please try again."))
            return result
        }finally{con.disconnect()}
    }
}
