import Foundation

/// Aufrufe der Edge Function watch-api direkt von der Watch (über das iPhone
/// oder WLAN). Gleiche Schnittstelle wie die Garmin-App (garmin/source/Api.mc).
/// Den Token liefert das iPhone mit den Tageswerten (DailySummary.apiToken).
enum WatchApi {
    static let url = URL(string: "https://assmvtdzjegddyqqaacx.supabase.co/functions/v1/watch-api")!

    enum ApiError: Error {
        case noToken
        case unauthorized
        case http(Int)
    }

    private static func post(_ body: [String: Any], token: String?) async throws -> Data {
        guard let token, !token.isEmpty else { throw ApiError.noToken }
        var body = body
        body["tzOffsetMin"] = TimeZone.current.secondsFromGMT() / 60
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.timeoutInterval = 20
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(token, forHTTPHeaderField: "X-Watch-Token")
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, response) = try await URLSession.shared.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if status == 401 { throw ApiError.unauthorized }
        guard status == 200 else { throw ApiError.http(status) }
        return data
    }

    private struct PlansResponse: Decodable { var plans: [PlanSummary] }
    private struct LogResponse: Decodable { var kcal: Int? }
    private struct WaterResponse: Decodable { var waterMl: Int?; var waterGoalMl: Int? }

    static func plans(token: String?) async throws -> [PlanSummary] {
        let data = try await post(["action": "plans"], token: token)
        return try JSONDecoder().decode(PlansResponse.self, from: data).plans
    }

    static func plan(id: String, dayId: String?, token: String?) async throws -> PlanDetail {
        var body: [String: Any] = ["action": "plan", "planId": id]
        if let dayId { body["dayId"] = dayId }
        let data = try await post(body, token: token)
        return try JSONDecoder().decode(PlanDetail.self, from: data)
    }

    /// Ein erledigter Satz → exercise_logs; liefert die geschätzten kcal.
    static func logSet(_ body: [String: Any], token: String?) async throws -> Int {
        var body = body
        body["action"] = "log_set"
        let data = try await post(body, token: token)
        return (try? JSONDecoder().decode(LogResponse.self, from: data).kcal) ?? 0
    }

    /// Wasser direkt speichern; liefert die neue Tagessumme.
    static func addWater(_ ml: Int, token: String?) async throws -> Int? {
        let data = try await post(["action": "water_add", "ml": ml], token: token)
        return try? JSONDecoder().decode(WaterResponse.self, from: data).waterMl
    }
}
