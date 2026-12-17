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

import android.os.Bundle
import androidx.lifecycle.repeatOnLifecycle
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.List
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.compose.*
import androidx.compose.animation.*

class MainActivity:ComponentActivity(){
    private val vm:PayViewModel by viewModels()
    override fun onCreate(savedInstanceState:Bundle?){
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent{ NativeApp(vm) }
    }
    override fun onResume(){
        super.onResume()
        val s=vm.ui.value
        if(s.w!=null&&!s.demo&&!s.busy)vm.request("load")
    }
}
val Violet=Color(0xFF6842F4)
val Night=Color(0xFF121121)
val Ink=Color(0xFF191627)
val Cloud=Color(0xFFF6F5FB)
val Geist=FontFamily(Font(R.font.geist))
val Editorial=FontFamily(Font(R.font.instrument))
val Round=RoundedCornerShape(20.dp)
val routes=listOf("Overview","Invoices","Clients","Reminders","Settings")
val symbols=listOf(Icons.Default.Home,Icons.AutoMirrored.Filled.List,Icons.Default.Person,Icons.Default.MailOutline,Icons.Default.Settings)
@Composable fun NativeApp(vm:PayViewModel){
    val state by vm.ui.collectAsStateWithLifecycle()
    val w=state.w
    val system=isSystemInDarkTheme()
    val prefs=androidx.compose.ui.platform.LocalContext.current.getSharedPreferences("appearance",0)
    var dark by rememberSaveable{mutableStateOf(prefs.getBoolean("dark",system))}
    val lifecycle=androidx.lifecycle.compose.LocalLifecycleOwner.current.lifecycle
    LaunchedEffect(lifecycle,w!=null,state.demo){
       if(w!=null&&!state.demo)lifecycle.repeatOnLifecycle(androidx.lifecycle.Lifecycle.State.RESUMED){
          while(true){kotlinx.coroutines.delay(60000);vm.request("load")}
       }
    }
    val scheme=if(dark)darkColorScheme(background=Night,primary=Color(0xFFB6A3FF),surface=Color(0xFF201E35),onSurface=Color.White,onBackground=Color.White)
      else lightColorScheme(background=Cloud,surface=Color.White,primary=Violet,onSurface=Ink,onBackground=Ink)
    MaterialTheme(colorScheme=scheme){
      CompositionLocalProvider(LocalTextStyle provides TextStyle(fontFamily=Geist,fontSize=15.sp)){
        key(w!=null){
          val nav=rememberNavController()
          val current=nav.currentBackStackEntryAsState().value?.destination?.route
          Scaffold(
           topBar={
            Column(Modifier.statusBarsPadding()){
             Row(Modifier.fillMaxWidth().padding(horizontal=12.dp),verticalAlignment=Alignment.CenterVertically){
              if(current!=null&&current !in routes&&current!="Start")IconButton({nav.popBackStack()}){Icon(Icons.AutoMirrored.Filled.ArrowBack,"Back")}
              Image(painterResource(R.drawable.mark),null,Modifier.size(34.dp))
              Text("PayNudge",fontFamily=Geist,fontSize=22.sp,fontWeight=FontWeight.Bold,letterSpacing=(-1).sp)
              Spacer(Modifier.weight(1f))
              if(w!=null&&!state.demo)IconButton({vm.request("load")}){Icon(Icons.Default.Refresh,"Sync")}
              if(state.demo)TextButton({vm.request("logout")}){Text("Exit")}
              IconButton({dark=!dark;prefs.edit().putBoolean("dark",dark).apply()}){Text(if(dark)"☀" else "☾",fontSize=24.sp)}
             }
             if(state.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
             if(state.demo||state.offline)Text(if(state.demo)"Sample workspace · Read only" else "Offline · Last saved view",Modifier.padding(horizontal=18.dp),color=scheme.primary,fontSize=13.sp)
             if(state.message.isNotBlank())Text(state.message,Modifier.fillMaxWidth().clickable{vm.notifyUser("")}.padding(14.dp),color=scheme.primary)
            }
           },
           bottomBar={
            if(w!=null&&current in routes)NavigationBar(containerColor=scheme.surface){
              routes.forEachIndexed{index,route->
                NavigationBarItem(selected=current==route,onClick={nav.navigate(route){popUpTo("Overview");launchSingleTop=true}},icon={Icon(symbols[index],route)},label={Text(if(index==3)"Nudges" else route,fontSize=10.sp,maxLines=1)})
              }
            }
           }
          ){pad->
            Box(Modifier.fillMaxSize().padding(pad).imePadding(),contentAlignment=Alignment.TopCenter){
              if(w==null)Image(painterResource(R.drawable.sky),null,Modifier.fillMaxSize(),contentScale=ContentScale.Crop,alpha=if(dark).1f else 1f)
              NavHost(nav,if(w==null)"Start" else "Overview",Modifier.widthIn(max=720.dp).fillMaxSize(),
                enterTransition={fadeIn()+slideInHorizontally{it/7}}, exitTransition={fadeOut()},
                popEnterTransition={fadeIn()+slideInHorizontally{-it/8}},popExitTransition={fadeOut()}){
                if(w==null){
                  composable("Start"){Welcome(nav,vm)}
                  listOf("login","register","forgot","reset","verify","verifyRequest").forEach{op->composable(op){Auth(nav,vm,op)}}
                }else{
                  routes.forEach{r->composable(r){when(r){
                    "Overview"->Dashboard(w,nav)
                    "Invoices"->Invoices(w,nav,vm)
                    "Clients"->Clients(w,nav)
                    "Reminders"->Stages(w,nav)
                    else->Preferences(w,nav,vm)
                  }}}
                  composable("invoice/{id}"){InvoiceDetails(w,nav,vm,it.arguments?.getString("id"))}
                  composable("edit/{id}"){EditInvoice(w,nav,vm,it.arguments?.getString("id"))}
                  composable("client/{id}"){ClientDetails(w,nav,vm,it.arguments?.getString("id"))}
                  composable("contact/{id}"){EditClient(w,nav,vm,it.arguments?.getString("id"))}
                  composable("stage/{id}"){EditStage(w,nav,vm,it.arguments?.getString("id")?.toIntOrNull())}
                  composable("billing"){Billing(w,vm)}
                  composable("history"){Page("Activity"){Events(w,100)}}
                  composable("verifyRequest"){Auth(nav,vm,"verifyRequest")}
                  composable("verify"){Auth(nav,vm,"verify")}
                }
              }
            }
          }
        }
      }
    }
}
