package expo.modules.wearsync

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * Persistente Warteschlange für Uhr-Nachrichten, die in Supabase landen sollen
 * (z. B. Wasser). Überlebt einen Prozess-Neustart; JS entfernt Einträge erst
 * nach erfolgreichem Speichern.
 */
internal object PendingQueue {
  private const val PREFS = "avora_wear_sync"
  private const val KEY = "pending"
  private const val MAX_ENTRIES = 200

  @Synchronized
  fun add(context: Context, path: String, data: String) {
    val list = read(context)
    list.put(
      JSONObject()
        .put("id", UUID.randomUUID().toString())
        .put("path", path)
        .put("data", data)
        .put("ts", System.currentTimeMillis()),
    )
    // Nie unbegrenzt wachsen lassen (z. B. wenn der Nutzer ausgeloggt ist).
    while (list.length() > MAX_ENTRIES) list.remove(0)
    write(context, list)
  }

  @Synchronized
  fun readJson(context: Context): String = read(context).toString()

  @Synchronized
  fun remove(context: Context, ids: List<String>) {
    if (ids.isEmpty()) return
    val toRemove = ids.toSet()
    val list = read(context)
    val kept = JSONArray()
    for (i in 0 until list.length()) {
      val entry = list.optJSONObject(i) ?: continue
      if (entry.optString("id") !in toRemove) kept.put(entry)
    }
    write(context, kept)
  }

  private fun read(context: Context): JSONArray = try {
    JSONArray(prefs(context).getString(KEY, "[]"))
  } catch (e: Exception) {
    JSONArray()
  }

  private fun write(context: Context, list: JSONArray) {
    prefs(context).edit().putString(KEY, list.toString()).apply()
  }

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
