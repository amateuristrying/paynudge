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

import android.content.Intent
import android.net.Uri
import androidx.compose.ui.platform.LocalContext

@Composable fun Clients(w:Workspace,nav:NavHostController){
    var query by rememberSaveable{mutableStateOf("")}
    Page("Clients"){
      Action("Add client"){nav.navigate("contact/new")}
      Input("Search clients",query){query=it}
      val matches=w.clients.filter{(it.s("name")+" "+it.s("email")+" "+it.s("company")).contains(query,true)}
      if(matches.isEmpty())Note("No matching clients.")
      val balances=w.invoices.filter{it.s("state")=="Open"}.groupBy{it.s("client")}
      matches.forEach{c->Cell(c.s("name"),c.s("email"),amounts(balances[c.s("id")].orEmpty())){nav.navigate("client/"+c.s("id"))}}
    }
}
@Composable fun ClientDetails(w:Workspace,nav:NavHostController,vm:PayViewModel,id:String?){
    val c=w.clients.find{it.s("id")==id}?:return Note("Client no longer available.")
    val own=w.invoices.filter{it.s("client")==id}
    Page(c.s("name")){
      Panel{
        Text(c.s("email"))
        if(c.s("company").isNotEmpty())Note(c.s("company"))
        Title("Outstanding")
        Text(amounts(own.filter{it.s("state")=="Open"}))
      }
      Action("Edit client",true){nav.navigate("contact/"+id)}
      InvoiceRows(own,w,nav)
      if(own.isEmpty())Remove("Delete client"){vm.request("deleteClient",json("id" to id)){nav.popBackStack()}}
    }
}
@Composable fun EditClient(w:Workspace,nav:NavHostController,vm:PayViewModel,id:String?){
    val c=w.clients.find{it.s("id")==id}
    var name by rememberSaveable{mutableStateOf(c?.s("name")?:"")}
    var email by rememberSaveable{mutableStateOf(c?.s("email")?:"")}
    var company by rememberSaveable{mutableStateOf(c?.s("company")?:"")}
    Page(if(c==null)"Add client" else "Edit client"){
      Input("Name",name){name=it}
      Input("Email",email){email=it.trim()}
      Input("Company (optional)",company){company=it}
      Action("Save client"){vm.request("client",json("id" to c?.s("id"),"name" to name,"email" to email,"company" to company)){nav.popBackStack()}}
    }
}
@Composable fun Stages(w:Workspace,nav:NavHostController){
    Page("Reminders"){
       Note(if(w.data.optBoolean("mailReady"))"Scheduled at "+w.data.s("hour")+":00 · "+w.data.s("zone") else "Email delivery off · Preview only")
       if(w.data.optBoolean("paused"))Note("All reminders paused")
       w.stages.forEach{s->
        val n=s.optInt("offset")
        Cell(s.s("name"),when{n==0->"On due date";n<0->(-n).toString()+" days before";else->"$n days after"},
            if(s.optBoolean("enabled"))"Enabled" else "Paused"){nav.navigate("stage/"+s.optInt("key"))}
       }
       if(w.pro)Action("Add a reminder"){nav.navigate("stage/-1")}
       else Action("Compare plans"){nav.navigate("billing")}
       Action("Reminder activity",true){nav.navigate("history")}
    }
}
@Composable fun EditStage(w:Workspace,nav:NavHostController,vm:PayViewModel,id:Int?){
    val item=w.stages.find{it.optInt("key")==id}
    var name by rememberSaveable{mutableStateOf(item?.s("name")?:"Custom reminder")}
    var subject by rememberSaveable{mutableStateOf(item?.s("subject")?:"Following up on {{invoice}}")}
    var body by rememberSaveable{mutableStateOf(item?.s("body")?:"Hi {{client}}, your balance of {{amount}} for {{invoice}} was due on {{due}}. {{instructions}}\n\n{{sender}}")}
    var offset by rememberSaveable{mutableStateOf(item?.s("offset")?:"21")}
    var enabled by rememberSaveable{mutableStateOf(item?.optBoolean("enabled")?:true)}
    Page(name){
      if(w.pro){
        if(id==-1)Input("Stage name",name){name=it}
        Input("Days from due date · negative for earlier",offset){offset=it}
        Toggle("Enable reminder",enabled){enabled=it}
        Input("Subject",subject){subject=it}
        Input("Message",body,lines=5){body=it}
        Note("{{client}}  {{invoice}}  {{amount}}  {{due}}  {{instructions}}  {{sender}}")
      }
      Panel{
        Note("Preview · first invoice or sample")
        Title(w.preview(subject))
        Text(w.preview(body))
      }
      if(w.pro)Action("Save reminder"){
        vm.request("template",json("key" to id,"enabled" to enabled,"name" to name,"offset" to offset.toIntOrNull(),"subject" to subject,"body" to body)){nav.popBackStack()}
      }else Note("Upgrade to Pro to change templates and timing.")
    }
}
@Composable fun Billing(w:Workspace,vm:PayViewModel){
    val ctx=LocalContext.current
    fun checkout(period:String){
       vm.request("billing",json("period" to period)){data->
          val uri=Uri.parse(data.s("url"))
          if(uri.scheme=="https"&&uri.host in listOf("checkout.stripe.com","billing.stripe.com"))
              ctx.startActivity(Intent(Intent.ACTION_VIEW,uri))
          else vm.notifyUser("The checkout address could not be verified.")
       }
    }
    Page("Subscription"){
      Title("Current plan · "+w.data.s("plan"))
      Note(w.data.s("subscription","No active subscription"))
      if(w.data.s("subscription")=="past_due")Text("Payment failed. Update your payment method in the portal.")
      Panel{Title("Free");Text("3 active invoices, standard emails and manual payment tracking.")}
      Panel{
       Title("Pro · $2.50 / month")
       Text("Unlimited active invoices subject to fair use, custom schedules and emails, CSV import and PDFs.")
       Note("Annual Pro · $25 per year. Save $5.")
       if(w.data.optBoolean("billingReady")){
        if(!w.pro){
          Action("Monthly · $2.50"){checkout("month")}
          Action("Annual · $25",true){checkout("year")}
        }
        if(w.data.optBoolean("portal"))Action("Manage billing and invoices",true){checkout("portal")}
       }else Note("Billing is not connected.")
      }
      Title("Subscription history")
      val past=w.data.rows("billingHistory")
      if(past.isEmpty())Note("No changes recorded.")
      past.forEach{Cell(it.s("plan"),it.s("at").take(10),it.s("status"))}
    }
}
@Composable fun Preferences(w:Workspace,nav:NavHostController,vm:PayViewModel){
    val a=w.data
    var sender by rememberSaveable{mutableStateOf(a.s("sender"))}
    var business by rememberSaveable{mutableStateOf(a.s("business"))}
    var instructions by rememberSaveable{mutableStateOf(a.s("instructions"))}
    var zone by rememberSaveable{mutableStateOf(a.s("zone"))}
    var hour by rememberSaveable{mutableStateOf(a.s("hour"))}
    var paused by rememberSaveable{mutableStateOf(a.optBoolean("paused"))}
    var notifications by rememberSaveable{mutableStateOf(a.optBoolean("notifications",true))}
    Page("Settings"){
      Cell(a.s("plan")+" plan","Subscription and billing","Manage →"){nav.navigate("billing")}
      Panel{
       Title("Business profile")
       Note(a.s("email"))
       Input("Sender name",sender){sender=it}
       Input("Business",business){business=it}
       Input("Payment instructions",instructions,lines=2){instructions=it}
       Input("Time zone",zone){zone=it}
       Input("Delivery hour · 0–23",hour){hour=it}
       Toggle("Pause all reminders",paused){paused=it}
       Toggle("Show overdue alerts on Overview",notifications){notifications=it}
       Action("Save preferences"){
          vm.request("settings",json("sender" to sender,"business" to business,"instructions" to instructions,"zone" to zone,"hour" to hour.toIntOrNull(),"paused" to paused,"notifications" to notifications)){vm.notifyUser("Preferences saved.")}
       }
      }
      Title("Security")
      if(a.optBoolean("verified"))Note("Account email verified")
      else Action("Verify email",true){nav.navigate("verifyRequest")}
      Note("Sign out to reset your password from Log in.")
      Action(if(vm.ui.value.demo)"Exit demo" else "Log out",true){vm.request("logout")}
    }
}
