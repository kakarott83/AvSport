package expo.modules.wearsync

import android.content.Context
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Brücke Handy ↔ Wear-OS-Uhr (Wearable Data Layer).
 *
 * Handy → Uhr: DataItems unter /avora/summary und /avora/workout (JSON-String
 * im Feld "json"). Die Uhr liest sie, sobald sie verbunden ist.
 * Uhr → Handy: Nachrichten kommen im WearMessageService an. Wasser-Einträge
 * landen zuerst in einer Warteschlange (PendingQueue), damit nichts verloren
 * geht, wenn die App gerade nicht läuft; JS arbeitet sie ab (lib/wearSync.ts).
 */
class WearSyncModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context not available" }

  override fun definition() = ModuleDefinition {
    Name("WearSync")

    Events(EVENT_MESSAGE, EVENT_PENDING)

    OnCreate { instance = this@WearSyncModule }
    OnDestroy { if (instance === this@WearSyncModule) instance = null }
    OnStartObserving { observing = true }
    OnStopObserving { observing = false }

    AsyncFunction("putDailySummary") { json: String, promise: Promise ->
      putJson(PATH_SUMMARY, json, promise)
    }

    AsyncFunction("putWorkoutState") { json: String, promise: Promise ->
      putJson(PATH_WORKOUT, json, promise)
    }

    // Verbundene Uhren + ob AvoraSport darauf installiert ist (Capability der Uhr-App).
    AsyncFunction("getWatchStatus") {
      val nodes = Tasks.await(Wearable.getNodeClient(context).connectedNodes)
      val withApp = try {
        Tasks.await(
          Wearable.getCapabilityClient(context).getCapability(CAPABILITY_WEAR_APP, CapabilityClient.FILTER_REACHABLE),
        ).nodes.map { it.id }.toSet()
      } catch (e: Exception) {
        emptySet()
      }
      mapOf(
        "watches" to nodes.map { mapOf("id" to it.id, "name" to it.displayName, "appInstalled" to (it.id in withApp)) },
      )
    }

    // Beim Deaktivieren: Tageswerte + Training von der Uhr entfernen.
    AsyncFunction("clearWatchData") {
      val client = Wearable.getDataClient(context)
      listOf(PATH_SUMMARY, PATH_WORKOUT).forEach { path ->
        Tasks.await(client.deleteDataItems(Uri.Builder().scheme("wear").path(path).build()))
      }
      null
    }

    Function("getPendingMessages") {
      PendingQueue.readJson(context)
    }

    Function("removePendingMessages") { ids: List<String> ->
      PendingQueue.remove(context, ids)
    }
  }

  private fun putJson(path: String, json: String, promise: Promise) {
    val request = PutDataMapRequest.create(path).apply {
      dataMap.putString("json", json)
      // Zeitstempel erzwingt ein Update, auch wenn sich der Inhalt nicht geändert hat.
      dataMap.putLong("ts", System.currentTimeMillis())
    }.asPutDataRequest().setUrgent()

    Wearable.getDataClient(context).putDataItem(request)
      .addOnSuccessListener { promise.resolve(null) }
      .addOnFailureListener { e -> promise.reject("ERR_WEAR_PUT", e.message ?: "putDataItem failed", e) }
  }

  /** Leitet eine Uhr-Nachricht an JS weiter. false, wenn gerade kein JS zuhört. */
  internal fun emitMessage(path: String, data: String): Boolean {
    if (!observing) return false
    sendEvent(EVENT_MESSAGE, mapOf("path" to path, "data" to data))
    return true
  }

  /** Meldet JS, dass neue Einträge in der Warteschlange liegen. */
  internal fun emitPending(): Boolean {
    if (!observing) return false
    sendEvent(EVENT_PENDING, emptyMap<String, Any>())
    return true
  }

  companion object {
    const val PATH_SUMMARY = "/avora/summary"
    const val PATH_WORKOUT = "/avora/workout"
    const val EVENT_MESSAGE = "onWatchMessage"
    const val EVENT_PENDING = "onPendingMessages"
    const val CAPABILITY_WEAR_APP = "avora_wear_app"

    @Volatile internal var instance: WearSyncModule? = null
    @Volatile internal var observing = false
  }
}
