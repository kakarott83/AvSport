import Foundation
import WatchConnectivity
import WatchKit

/// Hält den Stand vom iPhone und schickt Aktionen der Uhr zurück.
///
/// iPhone → Uhr: `applicationContext` mit den Schlüsseln "summary" und
/// "workout" (JSON-Strings, siehe modules/wear-sync/ios). Uhr → iPhone:
/// `["path": …, "data": …, "ts": …]` — per `sendMessage`, wenn das iPhone
/// erreichbar ist, sonst (nur Wasser) per `transferUserInfo` in die Warteschlange.
@MainActor
final class WatchStore: NSObject, ObservableObject {
    static let shared = WatchStore()

    @Published private(set) var summary: DailySummary = .empty
    @Published private(set) var workout: WorkoutState?
    @Published private(set) var phoneReachable = false

    private let summaryKey = "avora.summary"

    private override init() {
        super.init()
        if let cached = UserDefaults.standard.string(forKey: summaryKey),
           let s = DailySummary.from(json: cached) {
            summary = s.forToday()
        }
    }

    func activate() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        session.delegate = self
        session.activate()
    }

    /// Beim Öffnen: zuletzt empfangenen Kontext anwenden und das iPhone um frische Werte bitten.
    func refresh() {
        summary = summary.forToday()
        let session = WCSession.default
        guard session.activationState == .activated else { return }
        apply(context: session.receivedApplicationContext)
        phoneReachable = session.isReachable
        if session.isReachable {
            session.sendMessage(message(WatchPaths.requestSync), replyHandler: nil, errorHandler: nil)
        }
    }

    /// Zugang zu watch-api (Trainingspläne, Sätze, Wasser) — kommt vom iPhone.
    var apiToken: String? { summary.apiToken }

    // MARK: - Aktionen

    func addWater(_ ml: Int) {
        // Mit Token direkt speichern (klappt auch, wenn die iPhone-App zu ist)
        if let token = apiToken {
            var s = summary.forToday()
            s.waterMl += ml
            setSummary(s)
            WKInterfaceDevice.current().play(.success)
            Task {
                do {
                    if let total = try await WatchApi.addWater(ml, token: token) {
                        var updated = self.summary.forToday()
                        updated.waterMl = total
                        self.setSummary(updated)
                    }
                } catch {
                    // Server nicht erreichbar → über das iPhone nachreichen
                    self.queueWaterViaPhone(ml)
                }
            }
            return
        }
        queueWaterViaPhone(ml)
        var s = summary.forToday()
        s.waterMl += ml
        setSummary(s)
        WKInterfaceDevice.current().play(.success)
    }

    private func queueWaterViaPhone(_ ml: Int) {
        let payload = message(WatchPaths.waterAdd, data: "{\"ml\":\(ml)}")
        let session = WCSession.default
        guard session.activationState == .activated else { return }
        if session.isReachable {
            session.sendMessage(payload, replyHandler: nil) { _ in
                // Verbindung abgerissen → in die Warteschlange, kommt später an
                session.transferUserInfo(payload)
            }
        } else {
            session.transferUserInfo(payload)
        }
    }

    /// Trainings-Befehle nur bei bestehender Verbindung — veraltete Befehle wären schädlich.
    @discardableResult
    func sendWorkoutCommand(_ path: String) -> Bool {
        let session = WCSession.default
        guard session.activationState == .activated, session.isReachable else {
            WKInterfaceDevice.current().play(.failure)
            return false
        }
        session.sendMessage(message(path), replyHandler: nil, errorHandler: nil)
        WKInterfaceDevice.current().play(.click)
        return true
    }

    // MARK: - Intern

    private func message(_ path: String, data: String = "{}") -> [String: Any] {
        ["path": path, "data": data, "ts": Date().timeIntervalSince1970 * 1000]
    }

    private func setSummary(_ s: DailySummary) {
        summary = s
        if let data = try? JSONEncoder().encode(s), let json = String(data: data, encoding: .utf8) {
            UserDefaults.standard.set(json, forKey: summaryKey)
        }
    }

    private func apply(context: [String: Any]) {
        if context.isEmpty {
            // iPhone hat die Anbindung abgeschaltet (clearWatchData)
            if workout != nil { workout = nil }
            return
        }
        if let json = context["summary"] as? String, let s = DailySummary.from(json: json) {
            setSummary(s.forToday())
        } else if context["summary"] == nil {
            setSummary(.empty)
        }
        if let json = context["workout"] as? String, let w = WorkoutState.from(json: json), w.active {
            workout = w
        } else {
            workout = nil
        }
    }
}

extension WatchStore: WCSessionDelegate {
    nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        let context = session.receivedApplicationContext
        let reachable = session.isReachable
        Task { @MainActor in
            self.apply(context: context)
            self.phoneReachable = reachable
            self.refresh()
        }
    }

    nonisolated func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        Task { @MainActor in self.apply(context: applicationContext) }
    }

    nonisolated func sessionReachabilityDidChange(_ session: WCSession) {
        let reachable = session.isReachable
        Task { @MainActor in self.phoneReachable = reachable }
    }
}
