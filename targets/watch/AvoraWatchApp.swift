import SwiftUI

@main
struct AvoraWatchApp: App {
    @StateObject private var store = WatchStore.shared
    @StateObject private var router = Router()
    @Environment(\.scenePhase) private var scenePhase

    init() {
        WatchStore.shared.activate()
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
                .environmentObject(router)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { store.refresh() }
        }
    }
}

/// Seiten der Watch-App (wie die Garmin-App: Startseite → Kreis → Detail).
enum Route: Hashable {
    case metric(Metric)
    case water
    case plans
    case days(PlanSummary)
    case workout(planId: String, dayId: String?)
    case live          // vom iPhone gesteuertes Training (WatchConnectivity)
}

enum Metric: Hashable {
    case kcal, steps, protein
}

/// Gemeinsamer Navigationsstapel — das Logo setzt ihn zurück (→ Startseite).
@MainActor
final class Router: ObservableObject {
    @Published var path: [Route] = []

    func home() { path = [] }
    func open(_ route: Route) { path.append(route) }
}

struct RootView: View {
    @EnvironmentObject private var store: WatchStore
    @EnvironmentObject private var router: Router

    var body: some View {
        NavigationStack(path: $router.path) {
            HomeView()
                .navigationDestination(for: Route.self) { route in
                    destination(route)
                        .toolbar {
                            ToolbarItem(placement: .topBarTrailing) {
                                Button { router.home() } label: { LogoMark() }
                                    .accessibilityLabel(L10n.home)
                            }
                        }
                }
        }
        .tint(AvoraColors.calories)
        .onChange(of: store.workout != nil) { _, running in
            // Startet auf dem iPhone ein Training, zeigt die Uhr es direkt an
            if running && router.path.last != .live { router.open(.live) }
        }
    }

    @ViewBuilder
    private func destination(_ route: Route) -> some View {
        switch route {
        case .metric(let metric):
            MetricDetailView(metric: metric)
        case .water:
            WaterDetailView()
        case .plans:
            PlansView()
        case .days(let plan):
            DaysView(plan: plan)
        case .workout(let planId, let dayId):
            WorkoutRunView(planId: planId, dayId: dayId)
        case .live:
            if let workout = store.workout {
                WorkoutView(workout: workout, onShowHome: { router.home() })
            } else {
                Text(L10n.workoutFinished).foregroundStyle(.secondary)
            }
        }
    }
}

/// Kleines AvoraSport-Logo (Antippen → Startseite).
struct LogoMark: View {
    var body: some View {
        Image("logo")
            .resizable()
            .scaledToFit()
            .frame(width: 22, height: 22)
    }
}

enum AvoraColors {
    static let calories = Color(red: 0, green: 0.898, blue: 1)        // #00E5FF (Akzent)
    static let kcal = Color(red: 0.133, green: 0.773, blue: 0.369)    // #22C55E
    static let steps = Color(red: 1, green: 0.569, blue: 0)           // #FF9100
    static let protein = Color(red: 1, green: 0.322, blue: 0.322)     // #FF5252
    static let water = Color(red: 0.161, green: 0.714, blue: 0.965)   // #29B6F6
    static let rest = Color(red: 1, green: 0.569, blue: 0)            // #FF9100
    static let success = Color(red: 0.298, green: 0.686, blue: 0.314) // #4CAF50
    static let primary = Color(red: 0.039, green: 0.494, blue: 0.643) // #0A7EA4
    static let training = Color(red: 0.055, green: 0.231, blue: 0.165) // #0E3B2A
    static let track = Color(white: 0.165)
}
