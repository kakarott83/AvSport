import SwiftUI

@main
struct AvoraWatchApp: App {
    @StateObject private var store = WatchStore.shared
    @Environment(\.scenePhase) private var scenePhase

    init() {
        WatchStore.shared.activate()
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { store.refresh() }
        }
    }
}

/// Läuft auf dem iPhone ein Training, zeigt die Uhr es direkt an; sonst die Tagesübersicht.
struct RootView: View {
    @EnvironmentObject private var store: WatchStore
    @State private var showHome = false

    var body: some View {
        NavigationStack {
            if let workout = store.workout, !showHome {
                WorkoutView(workout: workout, onShowHome: { showHome = true })
            } else {
                HomeView(onOpenWorkout: { showHome = false })
            }
        }
        .tint(AvoraColors.calories)
        .onChange(of: store.workout == nil) { _, isNil in
            // Neues Training → wieder direkt anzeigen
            if isNil { showHome = false }
        }
    }
}

enum AvoraColors {
    static let calories = Color(red: 0, green: 0.898, blue: 1)        // #00E5FF
    static let water = Color(red: 0.161, green: 0.714, blue: 0.965)   // #29B6F6
    static let rest = Color(red: 1, green: 0.569, blue: 0)            // #FF9100
    static let success = Color(red: 0.298, green: 0.686, blue: 0.314) // #4CAF50
    static let primary = Color(red: 0.039, green: 0.494, blue: 0.643) // #0A7EA4
    static let track = Color(white: 0.165)
}
