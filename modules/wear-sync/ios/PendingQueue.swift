import Foundation

/// Persistente Warteschlange für Uhr-Nachrichten (Wasser) — Gegenstück zu
/// modules/wear-sync/android/…/PendingQueue.kt, gleiches JSON-Format.
enum PendingQueue {
  private static let key = "avora_wear_sync_pending"
  private static let maxEntries = 200
  private static let lock = NSLock()

  static func add(path: String, data: String, ts: Double) {
    lock.lock()
    defer { lock.unlock() }
    var list = read()
    list.append([
      "id": UUID().uuidString,
      "path": path,
      "data": data,
      "ts": ts,
    ])
    if list.count > maxEntries { list.removeFirst(list.count - maxEntries) }
    write(list)
  }

  static func readJson() -> String {
    lock.lock()
    defer { lock.unlock() }
    guard let data = try? JSONSerialization.data(withJSONObject: read()),
          let json = String(data: data, encoding: .utf8) else { return "[]" }
    return json
  }

  static func remove(ids: [String]) {
    guard !ids.isEmpty else { return }
    lock.lock()
    defer { lock.unlock() }
    let drop = Set(ids)
    write(read().filter { !drop.contains(($0["id"] as? String) ?? "") })
  }

  private static func read() -> [[String: Any]] {
    guard let raw = UserDefaults.standard.string(forKey: key),
          let data = raw.data(using: .utf8),
          let list = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return [] }
    return list
  }

  private static func write(_ list: [[String: Any]]) {
    guard let data = try? JSONSerialization.data(withJSONObject: list),
          let json = String(data: data, encoding: .utf8) else { return }
    UserDefaults.standard.set(json, forKey: key)
  }
}
