package expo.modules.wearsync

import android.util.Log
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.WearableListenerService

/**
 * Empfängt Nachrichten der Uhr. Wird von Google Play Services gestartet — auch
 * wenn die App geschlossen ist.
 *
 *  - /avora/water/…    → Warteschlange; JS speichert (läuft JS nicht: Headless-Task)
 *  - /avora/request-sync → Uhr will frische Tageswerte (JS oder Headless-Task)
 *  - /avora/workout/…  → nur bei geöffnetem Training sinnvoll, direkt an JS
 */
class WearMessageService : WearableListenerService() {

  override fun onMessageReceived(event: MessageEvent) {
    val path = event.path ?: return
    val data = event.data?.toString(Charsets.UTF_8) ?: "{}"
    val module = WearSyncModule.instance

    when {
      path.startsWith(PREFIX_WATER) -> {
        PendingQueue.add(this, path, data)
        if (module?.emitPending() != true) HeadlessRunner.run(applicationContext)
      }
      path == PATH_REQUEST_SYNC -> {
        if (module?.emitPending() != true) HeadlessRunner.run(applicationContext)
      }
      path.startsWith(PREFIX_WORKOUT) -> {
        if (module?.emitMessage(path, data) != true) {
          Log.i(TAG, "Trainings-Befehl $path ignoriert — kein Training geöffnet")
        }
      }
      else -> Log.w(TAG, "Unbekannter Pfad $path")
    }
  }

  private companion object {
    const val TAG = "WearSync"
    const val PREFIX_WATER = "/avora/water/"
    const val PREFIX_WORKOUT = "/avora/workout/"
    const val PATH_REQUEST_SYNC = "/avora/request-sync"
  }
}
