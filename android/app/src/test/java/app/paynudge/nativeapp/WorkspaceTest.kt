package app.paynudge.nativeapp

import org.junit.Test
import org.junit.Assert.*
import org.json.JSONArray
import java.util.Locale

class WorkspaceTest {
    private val invoice=json("amount" to 125075,"currency" to "USD","state" to "Open",
            "due" to "2026-12-17","client" to "a","number" to "INV-12")
    private val record=json("zone" to "UTC","plan" to "Pro","sender" to "June",
        "clients" to JSONArray().put(json("id" to "a","name" to "Sam")),
        "invoices" to JSONArray().put(invoice))
    @Test fun dueDatesAndClosedStates(){
        assertEquals("Due",invoice.status("2026-12-17"))
        assertEquals("Overdue",invoice.status("2026-12-18"))
        assertEquals("Upcoming",invoice.status("2026-12-16"))
        invoice.put("state","Paid")
        assertEquals("Paid",invoice.status("2026-12-21"))
    }
    @Test fun paymentTotalsRemainSeparateByCurrency(){
        val other=json("currency" to "INR","amount" to 145)
        assertEquals("USD 1,250.75  ·  INR 1.45", amounts(listOf(invoice,other)))
    }
    @Test fun accountAndTemplate(){
        val w=Workspace(record)
        assertTrue(w.pro)
        assertEquals("Sam · INV-12 · USD 1,250.75",w.preview("{{client}} · {{invoice}} · {{amount}}"))
        record.put("plan","Free")
        assertFalse(Workspace(record).pro)
    }
    @Test fun refuseInsecureRemoteServer(){
        assertThrows(IllegalArgumentException::class.java){Api().request("http://example.com","login",json(),null)}
    }
}
