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
    // Startseite / Detailseiten / Training auf der Uhr
    static var home: String { t("Startseite", "Home") }
    static var kcalLeft: String { t("kcal übrig", "kcal left") }
    static var steps: String { t("Schritte", "Steps") }
    static var protein: String { "Protein" }
    static var water: String { t("Wasser", "Water") }
    static var training: String { "Training" }
    static func ofValue(_ value: String) -> String { t("von \(value)", "of \(value)") }
    static func left(_ value: String) -> String { t("Noch \(value)", "\(value) left") }
    static var goalReached: String { t("Ziel erreicht!", "Goal reached!") }
    static var stepsFromHealth: String { t("aus Apple Health", "from Apple Health") }
    static func waterAdded(_ ml: Int) -> String { t("+\(ml) ml eingetragen", "+\(ml) ml logged") }
    static var noPlans: String {
        t("Noch keine Trainingspläne. Lege einen in der AvoraSport-App an.",
          "No training plans yet. Create one in the AvoraSport app.")
    }
    static func days(_ n: Int) -> String { t("\(n) Tage", "\(n) days") }
    static var circuit: String { t("Zirkel", "Circuit") }
    static var openPhoneApp: String {
        t("Öffne einmal AvoraSport auf dem iPhone, um die Uhr zu verbinden.",
          "Open AvoraSport on your iPhone once to connect the watch.")
    }
    static var noConnection: String { t("Keine Verbindung", "No connection") }
    static var endWorkout: String { t("Training beenden?", "End workout?") }
    static var round: String { t("Runde", "Round") }
    static var exercise: String { t("Übung", "Exercise") }
    static var finish: String { t("Beenden", "Finish") }
    static var startTimer: String { t("Zeit starten", "Start timer") }
    static var notSaved: String { t("Noch nicht alle Sätze gespeichert", "Some sets not saved yet") }

    static var finishOnPhone: String { t("Zum Abschließen auf dem iPhone tippen.", "Tap on your iPhone to finish.") }
}
