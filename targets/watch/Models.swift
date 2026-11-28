import Foundation

/// Nachrichten-Pfade — identisch mit Wear OS (wear/…/data/Models.kt) und modules/wear-sync.
enum WatchPaths {
    static let waterAdd = "/avora/water/add"
    static let requestSync = "/avora/request-sync"
    static let workoutSetDone = "/avora/workout/set-done"
    static let workoutSkipRest = "/avora/workout/skip-rest"
    static let workoutNext = "/avora/workout/next"
}

/// Tageswerte vom Handy (Dashboard-Stand).
struct DailySummary: Codable, Equatable {
    var date: String
    var kcalEaten: Int
    var kcalGoal: Int
    var waterMl: Int
    var waterGoalMl: Int

    static var empty: DailySummary {
        DailySummary(date: DailySummary.todayKey(), kcalEaten: 0, kcalGoal: 0, waterMl: 0, waterGoalMl: 0)
    }

    /// Werte von gestern zählen heute nicht mehr.
    func forToday() -> DailySummary {
        let today = DailySummary.todayKey()
        if date == today { return self }
        return DailySummary(date: today, kcalEaten: 0, kcalGoal: kcalGoal, waterMl: 0, waterGoalMl: waterGoalMl)
    }

    static func todayKey() -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }

    static func from(json: String?) -> DailySummary? {
        guard let data = json?.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(DailySummary.self, from: data)
    }
}

/// Zustand des laufenden Trainings auf dem Handy (app/(app)/active-workout.tsx).
struct WorkoutState: Decodable, Equatable {
    var active: Bool
    var planName: String
    var exercise: String
    var setNumber: Int
    var targetSets: Int
    var reps: String
    var weight: String
    var targetDurationSec: Int
    /// Epoch-Millis, wann die Pause endet; 0 = keine Pause.
    var restEndsAt: Double
    var restTotalSec: Int
    var isCircuit: Bool
    var round: Int
    var totalRounds: Int
    var exerciseIndex: Int
    var exerciseCount: Int
    var nextExercise: String
    var finished: Bool
    var kcal: Int

    enum CodingKeys: String, CodingKey {
        case active, planName, exercise, setNumber, targetSets, reps, weight, targetDurationSec,
             restEndsAt, restTotalSec, isCircuit, round, totalRounds, exerciseIndex, exerciseCount,
             nextExercise, finished, kcal
    }

    // Tolerant dekodieren: fehlende Felder → Standardwerte (z. B. `{ "active": false }`).
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        active = (try? c.decode(Bool.self, forKey: .active)) ?? false
        planName = (try? c.decode(String.self, forKey: .planName)) ?? ""
        exercise = (try? c.decode(String.self, forKey: .exercise)) ?? ""
        setNumber = (try? c.decode(Int.self, forKey: .setNumber)) ?? 1
        targetSets = (try? c.decode(Int.self, forKey: .targetSets)) ?? 0
        reps = (try? c.decode(String.self, forKey: .reps)) ?? ""
        weight = (try? c.decode(String.self, forKey: .weight)) ?? ""
        targetDurationSec = (try? c.decode(Int.self, forKey: .targetDurationSec)) ?? 0
        restEndsAt = (try? c.decode(Double.self, forKey: .restEndsAt)) ?? 0
        restTotalSec = (try? c.decode(Int.self, forKey: .restTotalSec)) ?? 0
        isCircuit = (try? c.decode(Bool.self, forKey: .isCircuit)) ?? false
        round = (try? c.decode(Int.self, forKey: .round)) ?? 1
        totalRounds = (try? c.decode(Int.self, forKey: .totalRounds)) ?? 0
        exerciseIndex = (try? c.decode(Int.self, forKey: .exerciseIndex)) ?? 0
        exerciseCount = (try? c.decode(Int.self, forKey: .exerciseCount)) ?? 0
        nextExercise = (try? c.decode(String.self, forKey: .nextExercise)) ?? ""
        finished = (try? c.decode(Bool.self, forKey: .finished)) ?? false
        kcal = (try? c.decode(Int.self, forKey: .kcal)) ?? 0
    }

    var restEndDate: Date { Date(timeIntervalSince1970: restEndsAt / 1000) }

    static func from(json: String?) -> WorkoutState? {
        guard let data = json?.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(WorkoutState.self, from: data)
    }
}
