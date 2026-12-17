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

import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.*
import java.time.LocalDate

@Composable fun PickFile(pdf:Boolean,vm:PayViewModel,success:(String)->Unit){
    val ctx=LocalContext.current
    val scope=rememberCoroutineScope()
    val launcher=rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()){uri->
      if(uri!=null)scope.launch{
       try{
        val data=withContext(Dispatchers.IO){
         val stream=ctx.contentResolver.openInputStream(uri)?:error("Cannot read file.")
         stream.use{
           val out=java.io.ByteArrayOutputStream()
           val buff=ByteArray(8192)
           val max=if(pdf)2097152 else 1000000
           while(true){
             val size=it.read(buff)
             if(size<0)break
             require(out.size()+size<=max){"File is too large."}
             out.write(buff,0,size)
           }
           if(pdf)Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP) else out.toString("UTF-8")
         }
        }
        success(data)
       }catch(e:Exception){vm.notifyUser(e.message?:"Could not open file.")}
      }
    }
    Action(if(pdf)"Choose PDF · up to 2 MB" else "Choose CSV · up to 500 invoices",true){
      launcher.launch(if(pdf)arrayOf("application/pdf")else arrayOf("text/*","application/csv","application/vnd.ms-excel"))
    }
}
@Composable fun Events(w:Workspace,count:Int){
    if(w.events.isEmpty())Note("Your invoice updates will appear here.")
    w.events.take(count).forEach{e->
       Cell(e.s("message"),e.s("invoice")+"  "+e.s("at").take(16).replace("T"," ")+" UTC")
    }
}
@Composable fun Dashboard(w:Workspace,nav:NavHostController){
    val open=w.invoices.filter{it.s("state")=="Open"}
    val day=w.day
    Page("Overview"){
        Column(Modifier.fillMaxWidth().clip(Round).background(Brush.linearGradient(listOf(Color(0xFF8162FD),Color(0xFF5530D4)))).padding(22.dp),verticalArrangement=Arrangement.spacedBy(9.dp)){
           Text("Outstanding",color=Color.White)
           Text(amounts(open),fontSize=31.sp,color=Color.White,fontFamily=Geist)
           Text(open.size.toString()+" active invoices",color=Color.White)
        }
        Panel{
          Cell("Overdue","Past due",amounts(open.filter{it.status(day)=="Overdue"}))
          Cell("Due soon","Next seven days",amounts(open.filter{it.s("due")>=day&&it.s("due")<=LocalDate.parse(day).plusDays(7).toString()}))
          Cell("Collected","This month",amounts(w.invoices.filter{it.s("paid").startsWith(day.take(7))}))
        }
        Action("+   Add invoice"){nav.navigate("edit/new")}
        if(w.data.optBoolean("notifications",true)&&open.any{it.status(day)=="Overdue"})Cell("Overdue invoices","Review outstanding payments","View →"){nav.navigate("Invoices")}
        Title("Recent activity")
        Events(w,4)
        TextButton({nav.navigate("history")}){Text("All activity →")}
    }
}
@Composable fun InvoiceRows(items:List<JSONObject>,w:Workspace,nav:NavHostController){
    if(items.isEmpty())Note("No matching invoices.")
    var limit by remember(items.size){mutableIntStateOf(40)}
    val today=w.day
    items.take(limit).forEach{i->
       Cell(w.client(i)?.s("name")?:"",i.s("number")+" · "+i.status(today),price(i.optLong("amount"),i.s("currency"))){
          nav.navigate("invoice/"+i.s("id"))
       }
    }
    if(items.size>limit)TextButton({limit+=40}){Text("Show more")}
}
@Composable fun Invoices(w:Workspace,nav:NavHostController,vm:PayViewModel){
    var query by rememberSaveable{mutableStateOf("")}
    var filter by rememberSaveable{mutableStateOf("All")}
    var csv by remember{mutableStateOf("")}
    Page("Invoices"){
      Action("Add invoice"){nav.navigate("edit/new")}
      if(w.pro){
        PickFile(false,vm){csv=it}
        if(csv.isNotEmpty())Panel{
           Note("Check headers before importing. All new invoices start active.")
           Text(csv.lines().take(2).joinToString("\n").take(230))
           Action("Confirm import"){vm.request("import",json("csv" to csv)){csv=""}}
           TextButton({csv=""}){Text("Cancel")}
        }
      }else TextButton({nav.navigate("billing")}){Text("Import CSV with Pro")}
      Input("Search client or invoice",query){query=it}
      Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(7.dp)){
        listOf("All","Upcoming","Due","Overdue","Paid","Cancelled","Draft").forEach{f->FilterChip(filter==f,{filter=f},{Text(f)})}
      }
      val day=w.day
      InvoiceRows(w.invoices.filter{(filter=="All"||filter==it.status(day))&&(it.s("number")+" "+w.client(it)?.s("name")).contains(query,true)},w,nav)
    }
}
@Composable fun InvoiceDetails(w:Workspace,nav:NavHostController,vm:PayViewModel,id:String?){
    val i=w.invoices.find{it.s("id")==id}?:return Note("Invoice no longer available.")
    fun status(value:String)=vm.request("state",json("id" to id,"state" to value))
    Page(i.s("number")){
      Panel{
        Title(price(i.optLong("amount"),i.s("currency")))
        Text(i.status(w.day),color=MaterialTheme.colorScheme.primary)
        Text(w.client(i)?.s("name")?:"")
        Note(w.client(i)?.s("email")?:"")
        Note("Issued "+i.s("issue")+"   ·   Due "+i.s("due"))
        if(!i.isNull("pdf"))Note("PDF attached")
      }
      if(i.s("state")=="Open")Action("Mark as paid"){status("Paid")}
      else {
        Note("Reminders stopped")
        Action(if(i.s("state")=="Draft")"Activate invoice" else "Reopen invoice"){status("Open")}
      }
      if(i.s("state") in listOf("Draft","Open")){
        Action("Edit invoice",true){nav.navigate("edit/"+id)}
        TextButton({status("Cancelled")}){Text("Cancel invoice")}
      }
      if(i.s("state") in listOf("Draft","Cancelled"))Remove("Delete invoice"){vm.request("deleteInvoice",json("id" to id)){nav.popBackStack()}}
    }
}
@Composable fun EditInvoice(w:Workspace,nav:NavHostController,vm:PayViewModel,id:String?){
    val i=w.invoices.find{it.s("id")==id}
    if(id!="new"&&i==null)return Note("Invoice not found.")
    val c=w.client(i)
    var number by rememberSaveable{mutableStateOf(i?.s("number")?:"")}
    var name by rememberSaveable{mutableStateOf(c?.s("name")?:"")}
    var email by rememberSaveable{mutableStateOf(c?.s("email")?:"")}
    var amount by rememberSaveable{mutableStateOf(i?.let{java.math.BigDecimal.valueOf(it.optLong("amount"),2).toPlainString()}?:"")}
    var currency by rememberSaveable{mutableStateOf(i?.s("currency")?:"USD")}
    var issue by rememberSaveable{mutableStateOf(i?.s("issue")?:w.day)}
    var due by rememberSaveable{mutableStateOf(i?.s("due")?:LocalDate.parse(w.day).plusDays(14).toString())}
    var pdf by remember{mutableStateOf<String?>(null)}
    fun save(state:String){
       vm.request("invoice",json("id" to i?.s("id"),"number" to number,"name" to name,"email" to email,"amount" to amount,"currency" to currency,
          "issue" to issue,"due" to due,"state" to state,"pdf" to pdf)){nav.popBackStack()}
    }
    Page(if(i==null)"New invoice" else "Edit invoice"){
      Input("Invoice number",number){number=it}
      if(w.clients.isNotEmpty())Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp)){
        w.clients.take(40).forEach{client->AssistChip({name=client.s("name");email=client.s("email")},{Text(client.s("name"))})}
      }
      Input("Client name",name){name=it}
      Input("Client email",email){email=it.trim()}
      Input("Amount",amount){amount=it.trim()}
      Input("Currency code",currency){currency=it.uppercase().take(3)}
      Input("Issue date · YYYY-MM-DD",issue){issue=it}
      Input("Due date · YYYY-MM-DD",due){due=it}
      if(w.pro)PickFile(true,vm){pdf=it}
      if(pdf!=null||i?.s("pdf")?.isNotEmpty()==true)Note("PDF attached")
      Action("Save and activate"){save("Open")}
      Action("Save draft",true){save("Draft")}
    }
}
