import ExpoModulesCore
import WatchConnectivity

/// iPhone-Seite der Uhr-Brücke — gleiches JS-API wie Android (modules/wear-sync/index.ts).
///
/// iPhone → Uhr: `updateApplicationContext` mit "summary" / "workout" (JSON-Strings).
/// Uhr → iPhone: `sendMessage` / `transferUserInfo` mit ["path", "data", "ts"].
/// Wasser landet zuerst in der PendingQueue (UserDefaults); JS arbeitet sie ab.
public class WearSyncModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WearSync")

    Events(WatchSessionManager.eventMessage, WatchSessionManager.eventPending)

    OnCreate {
      WatchSessionManager.shared.module = self
      WatchSessionManager.shared.activate()
    }

    OnDestroy {
      if WatchSessionManager.shared.module === self {
        WatchSessionManager.shared.module = nil
      }
    }

    OnStartObserving {
      WatchSessionManager.shared.observing = true
    }

    OnStopObserving {
      WatchSessionManager.shared.observing = false
    }

    AsyncFunction("putDailySummary") { (json: String) in
      WatchSessionManager.shared.updateContext(key: "summary", value: json)
    }

    AsyncFunction("putWorkoutState") { (json: String) in
      WatchSessionManager.shared.updateContext(key: "workout", value: json)
    }

    AsyncFunction("getWatchStatus") { () -> [String: Any] in
      WatchSessionManager.shared.status()
    }

    AsyncFunction("clearWatchData") {
      WatchSessionManager.shared.clearContext()
    }

    // Enthält dieser Build die Watch-App? (nur mit AVORA_APPLE_WATCH=1, siehe app.config.js)
    Function("isWatchAppBundled") { () -> Bool in
      let watchDir = Bundle.main.bundleURL.appendingPathComponent("Watch", isDirectory: true)
      return FileManager.default.fileExists(atPath: watchDir.path)
    }

    Function("getPendingMessages") { () -> String in
      PendingQueue.readJson()
    }

    Function("removePendingMessages") { (ids: [String]) in
      PendingQueue.remove(ids: ids)
    }
  }

  func emit(_ event: String, _ body: [String: Any?]) {
    sendEvent(event, body)
  }
}

/// Hält die WCSession (muss früh aktiviert werden, damit Nachrichten der Uhr
/// auch bei einem Hintergrund-Start der App ankommen).
final class WatchSessionManager: NSObject, WCSessionDelegate {
  static let shared = WatchSessionManager()
  static let eventMessage = "onWatchMessage"
  static let eventPending = "onPendingMessages"

  weak var module: WearSyncModule?
  var observing = false

  private let lock = NSLock()
  private var context: [String: Any] = [:]
  private var contextDirty = false

  func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    if session.delegate == nil { session.delegate = self }
    if session.activationState != .activated { session.activate() }
  }

  // MARK: iPhone → Uhr

  func updateContext(key: String, value: String) {
    lock.lock()
    context[key] = value
    context["ts"] = Date().timeIntervalSince1970
    contextDirty = true
    lock.unlock()
    flushContext()
  }

  func clearContext() {
    lock.lock()
    context = [:]
    contextDirty = true
    lock.unlock()
    flushContext()
  }

  /// Sendet den aktuellen Kontext, sobald die Session aktiv ist und eine Uhr mit App existiert.
  private func flushContext() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
    lock.lock()
    let snapshot = context
    let dirty = contextDirty
    contextDirty = false
    lock.unlock()
    guard dirty else { return }
    do {
      try session.updateApplicationContext(snapshot)
    } catch {
      lock.lock()
      contextDirty = true
      lock.unlock()
      NSLog("[WearSync] updateApplicationContext failed: \(error.localizedDescription)")
    }
  }

  func status() -> [String: Any] {
    guard WCSession.isSupported() else { return ["watches": []] }
    let session = WCSession.default
    guard session.activationState == .activated, session.isPaired else { return ["watches": []] }
    // Ist die Watch-App überhaupt Teil dieses Builds? (nur mit AVORA_APPLE_WATCH=1)
    return [
      "watches": [[
        "id": "apple-watch",
        "name": "Apple Watch",
        "appInstalled": session.isWatchAppInstalled,
      ]],
    ]
  }

  // MARK: Uhr → iPhone

  private func handle(_ payload: [String: Any]) {
    guard let path = payload["path"] as? String else { return }
    let data = payload["data"] as? String ?? "{}"

    if path.hasPrefix("/avora/water/") {
      let ts = (payload["ts"] as? Double) ?? Date().timeIntervalSince1970 * 1000
      PendingQueue.add(path: path, data: data, ts: ts)
      emitPending()
    } else if path == "/avora/request-sync" {
      emitPending()
    } else if path.hasPrefix("/avora/workout/") {
      if observing { module?.emit(WatchSessionManager.eventMessage, ["path": path, "data": data]) }
    }
  }

  /// Ohne laufendes JS bleibt die Warteschlange liegen und wird beim nächsten App-Start abgearbeitet.
  private func emitPending() {
    if observing { module?.emit(WatchSessionManager.eventPending, [:]) }
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if activationState == .activated {
      lock.lock()
      contextDirty = contextDirty || !context.isEmpty
      lock.unlock()
      flushContext()
    }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    // Uhr gewechselt → neu aktivieren (Apple-Vorgabe)
    session.activate()
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    lock.lock()
    contextDirty = true
    lock.unlock()
    flushContext()
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    handle(message)
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    handle(userInfo)
  }
}
