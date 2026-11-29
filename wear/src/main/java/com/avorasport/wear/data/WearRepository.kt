package com.avorasport.wear.data

import android.content.Context
import android.util.Log
import androidx.wear.tiles.TileService
import com.avorasport.wear.tile.SummaryTileService
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.tasks.await
import org.json.JSONObject

/**
 * Hält den Stand vom Handy (Tageswerte + laufendes Training) und schickt
 * Aktionen der Uhr zurück. Die Tageswerte werden zusätzlich in den
 * SharedPreferences gecacht, damit die Tile sie ohne Data-Layer-Abfrage lesen kann.
 */
object WearRepository {
    private const val TAG = "AvoraWear"
    private const val PREFS = "avora_wear"
    private const val KEY_SUMMARY = "summary"

    private val _summary = MutableStateFlow(DailySummary.EMPTY)
    val summary: StateFlow<DailySummary> = _summary.asStateFlow()

    private val _workout = MutableStateFlow<WorkoutState?>(null)
    val workout: StateFlow<WorkoutState?> = _workout.asStateFlow()

    /** true, sobald mindestens ein Handy per Bluetooth/WLAN verbunden ist. */
    private val _phoneConnected = MutableStateFlow(true)
    val phoneConnected: StateFlow<Boolean> = _phoneConnected.asStateFlow()

    fun cachedSummary(context: Context): DailySummary =
        DailySummary.fromJson(prefs(context).getString(KEY_SUMMARY, null))?.forToday()
            ?: DailySummary.EMPTY

    /** Beim Start der App: Cache + aktuelle DataItems laden, Handy um frische Daten bitten. */
    suspend fun load(context: Context) {
        _summary.value = cachedSummary(context)
        try {
            val items = Wearable.getDataClient(context).dataItems.await()
            try {
                items.forEach { applyItem(context, it) }
            } finally {
                items.release()
            }
        } catch (e: Exception) {
            Log.w(TAG, "DataItems laden fehlgeschlagen", e)
        }
        sendToPhone(context, Paths.REQUEST_SYNC)
    }

    fun onDataChanged(context: Context, events: DataEventBuffer) {
        events.forEach { event ->
            when (event.type) {
                DataEvent.TYPE_CHANGED -> applyItem(context, event.dataItem)
                // Uhr-Anbindung in der Handy-App deaktiviert → Anzeige leeren
                DataEvent.TYPE_DELETED -> when (event.dataItem.uri.path) {
                    Paths.SUMMARY -> setSummary(context, DailySummary.EMPTY)
                    Paths.WORKOUT -> _workout.value = null
                }
            }
        }
    }

    private fun applyItem(context: Context, item: DataItem) {
        val path = item.uri.path ?: return
        val json = DataMapItem.fromDataItem(item).dataMap.getString("json")
        when (path) {
            Paths.SUMMARY -> DailySummary.fromJson(json)?.let { setSummary(context, it.forToday()) }
            Paths.WORKOUT -> _workout.value = WorkoutState.fromJson(json)?.takeIf { it.active }
        }
    }

    private fun setSummary(context: Context, summary: DailySummary) {
        _summary.value = summary
        prefs(context).edit().putString(KEY_SUMMARY, summary.toJson()).apply()
        TileService.getUpdater(context).requestUpdate(SummaryTileService::class.java)
    }

    /** Wasser eintragen: sofort lokal anzeigen, das Handy speichert in Supabase. */
    suspend fun addWater(context: Context, ml: Int): Boolean {
        val sent = sendToPhone(context, Paths.WATER_ADD, JSONObject().put("ml", ml).toString())
        if (sent) {
            val current = _summary.value.forToday()
            setSummary(context, current.copy(waterMl = current.waterMl + ml))
        }
        return sent
    }

    /** Schickt eine Nachricht an alle verbundenen Handys. Liefert false ohne Verbindung. */
    suspend fun sendToPhone(context: Context, path: String, payload: String = "{}"): Boolean {
        return try {
            val nodes = Wearable.getNodeClient(context).connectedNodes.await()
            _phoneConnected.value = nodes.isNotEmpty()
            val client = Wearable.getMessageClient(context)
            nodes.forEach { node -> client.sendMessage(node.id, path, payload.toByteArray()).await() }
            nodes.isNotEmpty()
        } catch (e: Exception) {
            Log.w(TAG, "Nachricht $path nicht gesendet", e)
            false
        }
    }

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
