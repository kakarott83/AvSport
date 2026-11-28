import Foundation

/// Texte DE/EN je nach Systemsprache der Uhr (wie die Wear-OS-App: Deutsch als Standard).
enum L10n {
    private static let isGerman: Bool = {
        let code = Locale.preferredLanguages.first?.prefix(2) ?? "de"
        return code == "de" || code != "en"
    }()

    private static func t(_ de: String, _ en: String) -> String { isGerman ? de : en }

    static var today: String { t("Heute", "Today") }
    static var kcal: String { "kcal" }
    static func ofKcal(_ goal: String) -> String { t("von \(goal) kcal", "of \(goal) kcal") }
    static var liters: String { t("Liter", "liters") }
    static func ofLiters(_ goal: String) -> String { t("von \(goal) l", "of \(goal) l") }
    static func addWater(_ ml: Int) -> String { t("+\(ml) ml Wasser", "+\(ml) ml water") }
    static var phoneNotConnected: String { t("iPhone nicht verbunden", "iPhone not connected") }
    static var enableOnPhone: String {
        t("In der AvoraSport-App unter Profil → Geräte die Apple Watch aktivieren.",
          "Turn on the Apple Watch in the AvoraSport app under Profile → Devices.")
    }

    static var workoutRunning: String { t("Training läuft", "Workout running") }
    static var freeWorkout: String { t("Freies Training", "Free workout") }
    static func setOf(_ n: Int, _ total: Int) -> String { t("Satz \(n) von \(total)", "Set \(n) of \(total)") }
    static func setN(_ n: Int) -> String { t("Satz \(n)", "Set \(n)") }
    static func roundOf(_ n: Int, _ total: Int) -> String { t("Runde \(n) von \(total)", "Round \(n) of \(total)") }
    static func repsAtWeight(_ reps: String, _ weight: String) -> String { "\(reps) × \(weight) kg" }
    static func repsOnly(_ reps: String) -> String { t("\(reps) Wdh.", "\(reps) reps") }
    static var setDone: String { t("Satz erledigt", "Set done") }
    static var nextExercise: String { t("Nächste Übung", "Next exercise") }
    static var rest: String { t("Pause", "Rest") }
    static func upNext(_ name: String) -> String { t("Als Nächstes: \(name)", "Up next: \(name)") }
    static var skipRest: String { t("Überspringen", "Skip") }
    static func kcalBurned(_ kcal: Int) -> String { t("\(kcal) kcal verbrannt", "\(kcal) kcal burned") }
    static var workoutFinished: String { t("Training geschafft!", "Workout complete!") }
    static var finishOnPhone: String { t("Zum Abschließen auf dem iPhone tippen.", "Tap on your iPhone to finish.") }
}
