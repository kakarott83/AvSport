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
    var proteinG: Int
    var proteinGoalG: Int
    var steps: Int
    var stepGoal: Int
    /// Zugang zu watch-api (vom iPhone, siehe lib/wearSync.ts → ensureApiToken)
    var apiToken: String?

    init(date: String, kcalEaten: Int = 0, kcalGoal: Int = 0, waterMl: Int = 0, waterGoalMl: Int = 0,
         proteinG: Int = 0, proteinGoalG: Int = 0, steps: Int = 0, stepGoal: Int = 0, apiToken: String? = nil) {
        self.date = date
        self.kcalEaten = kcalEaten
        self.kcalGoal = kcalGoal
        self.waterMl = waterMl
        self.waterGoalMl = waterGoalMl
        self.proteinG = proteinG
        self.proteinGoalG = proteinGoalG
        self.steps = steps
        self.stepGoal = stepGoal
        self.apiToken = apiToken
    }

    enum CodingKeys: String, CodingKey {
        case date, kcalEaten, kcalGoal, waterMl, waterGoalMl, proteinG, proteinGoalG, steps, stepGoal, apiToken
    }

    // Tolerant: ältere iPhone-Versionen schicken nicht alle Felder.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        date = (try? c.decode(String.self, forKey: .date)) ?? DailySummary.todayKey()
        kcalEaten = (try? c.decode(Int.self, forKey: .kcalEaten)) ?? 0
        kcalGoal = (try? c.decode(Int.self, forKey: .kcalGoal)) ?? 0
        waterMl = (try? c.decode(Int.self, forKey: .waterMl)) ?? 0
        waterGoalMl = (try? c.decode(Int.self, forKey: .waterGoalMl)) ?? 0
        proteinG = (try? c.decode(Int.self, forKey: .proteinG)) ?? 0
        proteinGoalG = (try? c.decode(Int.self, forKey: .proteinGoalG)) ?? 0
        steps = (try? c.decode(Int.self, forKey: .steps)) ?? 0
        stepGoal = (try? c.decode(Int.self, forKey: .stepGoal)) ?? 0
        apiToken = try? c.decode(String.self, forKey: .apiToken)
    }

    static var empty: DailySummary { DailySummary(date: DailySummary.todayKey()) }

    /// Werte von gestern zählen heute nicht mehr (Ziele und Token bleiben).
    func forToday() -> DailySummary {
        let today = DailySummary.todayKey()
        if date == today { return self }
        return DailySummary(date: today, kcalGoal: kcalGoal, waterGoalMl: waterGoalMl,
                            proteinGoalG: proteinGoalG, stepGoal: stepGoal, apiToken: apiToken)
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

// MARK: - Trainingspläne (watch-api)

struct PlanDay: Decodable, Identifiable, Hashable {
    var id: String
    var label: String
}

struct PlanSummary: Decodable, Identifiable, Hashable {
    var id: String
    var title: String
    var circuit: Bool
    var days: [PlanDay]
}

struct PlanExercise: Decodable, Hashable {
    var name: String
    var sets: Int
    var reps: Int
    var duration: Int
    var weight: Double
    var rest: Int
}

struct PlanDetail: Decodable {
    var title: String
    var circuit: Bool
    var rounds: Int
    var restEx: Int
    var restRound: Int
    var exercises: [PlanExercise]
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
