package expo.modules.wearsync

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import com.facebook.react.ReactApplication
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext

/**
 * Startet den JS-Headless-Task „AvoraWearSync“ (registriert in index.ts), wenn
 * die App nicht läuft. Der Task arbeitet die PendingQueue ab und schickt der
 * Uhr frische Tageswerte.
 *
 * Bewusst ohne eigenen HeadlessJsTaskService: Ein Service-Start aus dem
 * Hintergrund ist ab Android 8 eingeschränkt — der WearableListenerService ist
 * dagegen von Play Services gebunden, die React-Instanz läuft im selben Prozess.
 * Ein WakeLock hält die CPU wach, bis der Task fertig ist (max. TIMEOUT_MS).
 */
internal object HeadlessRunner {
  private const val TAG = "WearSync"
  const val TASK_NAME = "AvoraWearSync"
  private const val TIMEOUT_MS = 30_000L

  fun run(context: Context) {
    acquireWakeLock(context)
    Handler(Looper.getMainLooper()).post {
      try {
        val host = (context.applicationContext as? ReactApplication)?.reactHost
        if (host == null) {
          Log.w(TAG, "Kein ReactHost — Headless-Task nicht gestartet")
          return@post
        }
        val current = host.currentReactContext
        if (current != null) {
          startTask(current)
        } else {
          host.addReactInstanceEventListener(object : ReactInstanceEventListener {
            override fun onReactContextInitialized(context: ReactContext) {
              host.removeReactInstanceEventListener(this)
              startTask(context)
            }
          })
          host.start()
        }
      } catch (e: Exception) {
        Log.w(TAG, "Headless-Task konnte nicht starten", e)
      }
    }
  }

  private fun startTask(reactContext: ReactContext) {
    Handler(Looper.getMainLooper()).post {
      try {
        val config = HeadlessJsTaskConfig(TASK_NAME, Arguments.createMap(), TIMEOUT_MS, true)
        HeadlessJsTaskContext.getInstance(reactContext).startTask(config)
      } catch (e: Exception) {
        // z. B. Task nicht registriert oder schon aktiv — die Warteschlange bleibt erhalten.
        Log.w(TAG, "Headless-Task-Start fehlgeschlagen", e)
      }
    }
  }

  private fun acquireWakeLock(context: Context) {
    try {
      val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AvoraSport:WearSync").acquire(TIMEOUT_MS)
    } catch (e: Exception) {
      Log.w(TAG, "WakeLock nicht verfügbar", e)
    }
  }
}
