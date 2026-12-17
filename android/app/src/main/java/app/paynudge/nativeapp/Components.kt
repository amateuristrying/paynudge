package app.paynudge.nativeapp

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.*
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.text.input.*
import androidx.compose.ui.unit.*
import androidx.navigation.NavHostController
import org.json.JSONObject

@Composable fun Page(title:String="",content:@Composable ColumnScope.()->Unit){
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp),verticalArrangement=Arrangement.spacedBy(14.dp)){
        if(title.isNotEmpty())Text(title,fontSize=30.sp,fontFamily=Geist,fontWeight=FontWeight.SemiBold,letterSpacing=(-1).sp)
        content()
        Spacer(Modifier.height(22.dp))
    }
}
@Composable fun Panel(content:@Composable ColumnScope.()->Unit){
    Surface(Modifier.fillMaxWidth(),shape=Round,color=MaterialTheme.colorScheme.surface){
        Column(Modifier.padding(17.dp),verticalArrangement=Arrangement.spacedBy(10.dp),content=content)
    }
}
@Composable fun Action(text:String,secondary:Boolean=false,click:()->Unit){
    val m=Modifier.fillMaxWidth().heightIn(min=49.dp)
    if(secondary)OutlinedButton(click,m,shape=RoundedCornerShape(14.dp)){Text(text)}
    else Button(click,m,shape=RoundedCornerShape(14.dp)){Text(text)}
}
@Composable fun Input(label:String,value:String,secret:Boolean=false,lines:Int=1,onChange:(String)->Unit){
    OutlinedTextField(value,onChange,Modifier.fillMaxWidth(),label={Text(label)},shape=RoundedCornerShape(14.dp),
        singleLine=lines==1,minLines=lines,visualTransformation=if(secret)PasswordVisualTransformation() else VisualTransformation.None)
}
@Composable fun Note(text:String){Text(text,fontFamily=Geist,fontSize=13.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)}
@Composable fun Title(text:String){Text(text,fontSize=19.sp,fontWeight=FontWeight.SemiBold,fontFamily=Geist)}
@Composable fun Cell(title:String,sub:String,right:String="",click:(()->Unit)?=null){
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(MaterialTheme.colorScheme.surface)
        .then(if(click!=null)Modifier.clickable{click()} else Modifier).padding(14.dp),verticalAlignment=Alignment.CenterVertically){
        Column(Modifier.weight(1f)){Text(title,fontFamily=Geist);Note(sub)}
        if(right.isNotBlank()) Text(right,Modifier.widthIn(max=145.dp),color=MaterialTheme.colorScheme.primary,fontSize=13.sp)
    }
}
@Composable fun Welcome(nav:NavHostController,vm:PayViewModel){
    Page{
        Spacer(Modifier.height(38.dp))
        Text("Get paid.",fontSize=53.sp,letterSpacing=(-3).sp,fontFamily=Geist,fontWeight=FontWeight.Bold)
        Text("Without chasing.",fontFamily=Editorial,fontSize=48.sp,lineHeight=51.sp,color=MaterialTheme.colorScheme.primary)
        Text("Keep invoices, clients and follow-ups in sync with your PayNudge workspace.",lineHeight=23.sp)
        Spacer(Modifier.height(60.dp))
        Panel{
            Action("Log in"){nav.navigate("login")}
            Action("Create account",true){nav.navigate("register")}
            TextButton({vm.sample()}){Text("Explore sample data →")}
        }
    }
}
@Composable fun Auth(nav:NavHostController,vm:PayViewModel,op:String){
    var name by rememberSaveable{mutableStateOf("")}
    var email by rememberSaveable{mutableStateOf(vm.ui.value.w?.data?.s("email")?:"")}
    var password by remember{mutableStateOf("")}
    var code by remember{mutableStateOf("")}
    var server by rememberSaveable{mutableStateOf(vm.server)}
    val title=when(op){"register"->"Create account";"login"->"Log in";"forgot"->"Reset password";"verifyRequest"->"Verify email";"verify"->"Confirm email";else->"New password"}
    Page(title){
        Panel{
            if(op=="register")Input("Name or business",name){name=it}
            if(op in listOf("reset","verify")){
                Note("If the account exists, use the code sent to your inbox within 15 minutes.")
                Input("One-time code",code){code=it.trim()}
            }else Input("Email",email){email=it.trim()}
            if(op in listOf("login","register","reset"))Input("Password · 10+ characters",password,true){password=it}
            if(vm.ui.value.w==null){
              Input("PayNudge server URL",server){server=it.trim()}
              Note("Use your HTTPS server or the USB development address shown above.")
            }
            Action(if(op=="forgot"||op=="verifyRequest")"Request code" else title){
                vm.server=server
                vm.request(op,json("name" to name,"email" to email,"password" to password,"code" to code,"zone" to java.util.TimeZone.getDefault().id)){
                    when(op){
                      "forgot"->nav.navigate("reset")
                      "verifyRequest"->nav.navigate("verify")
                      "reset"->nav.navigate("login"){popUpTo("Start")}
                      "verify"->if(vm.ui.value.w!=null){nav.popBackStack("Settings",false);vm.request("load")}else nav.navigate("login")
                    }
                }
            }
            if(op=="login")TextButton({nav.navigate("forgot")}){Text("Forgot password?")}
        }
    }
}
@Composable fun Remove(label:String,action:()->Unit){
 var open by remember{mutableStateOf(false)}
 TextButton({open=true}){Text(label,color=MaterialTheme.colorScheme.error)}
 if(open)AlertDialog(onDismissRequest={open=false},title={Text("$label?")},text={Text("This action cannot be undone.")},
    confirmButton={TextButton({open=false;action()}){Text("Delete")}},
    dismissButton={TextButton({open=false}){Text("Keep")}})
}
@Composable fun Toggle(label:String,enabled:Boolean,change:(Boolean)->Unit){
 Row(verticalAlignment=Alignment.CenterVertically){Text(label,Modifier.weight(1f));Switch(enabled,change)}
}
