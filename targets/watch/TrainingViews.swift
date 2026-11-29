import SwiftUI
import WatchKit

/// Trainingspläne (watch-api) → ggf. Tag wählen → Training auf der Uhr.
struct PlansView: View {
    @EnvironmentObject private var store: WatchStore
    @EnvironmentObject private var router: Router
    @State private var plans: [PlanSummary]?
    @State private var error: String?

    var body: some View {
        Group {
            if let error {
                Text(error).font(.footnote).multilineTextAlignment(.center).foregroundStyle(.secondary)
            } else if let plans {
                if plans.isEmpty {
                    Text(L10n.noPlans).font(.footnote).multilineTextAlignment(.center).foregroundStyle(.secondary)
                } else {
                    List(plans) { plan in
                        Button {
                            if plan.days.count > 1 {
                                router.open(.days(plan))
                            } else {
                                router.open(.workout(planId: plan.id, dayId: plan.days.first?.id))
                            }
                        } label: {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(plan.title).font(.headline).lineLimit(2)
                                if plan.days.count > 1 {
                                    Text(L10n.days(plan.days.count)).font(.footnote).foregroundStyle(.secondary)
                                } else if plan.circuit {
                                    Text(L10n.circuit).font(.footnote).foregroundStyle(.secondary)
                                }
                            }
                        }
                    }
                }
            } else {
                ProgressView()
            }
        }
        .navigationTitle(L10n.training)
        .task { await load() }
    }

    private func load() async {
        do {
            plans = try await WatchApi.plans(token: store.apiToken)
        } catch WatchApi.ApiError.noToken {
            error = L10n.openPhoneApp
        } catch {
            self.error = L10n.noConnection
        }
    }
}

struct DaysView: View {
    @EnvironmentObject private var router: Router
    var plan: PlanSummary

    var body: some View {
        List(plan.days) { day in
            Button(day.label.isEmpty ? plan.title : day.label) {
                router.open(.workout(planId: plan.id, dayId: day.id))
            }
        }
        .navigationTitle(plan.title)
    }
}

/// Training direkt auf der Uhr — gleicher Ablauf wie active-workout.tsx und die
/// Garmin-App: Sätze, Pausen, Zirkel-Runden, Zeit-Übungen. Jeder Satz → exercise_logs.
struct WorkoutRunView: View {
    @EnvironmentObject private var store: WatchStore
    @EnvironmentObject private var router: Router
    var planId: String
    var dayId: String?

    private enum Phase { case loading, ready, timed, rest, done, error }

    @State private var phase: Phase = .loading
    @State private var plan: PlanDetail?
    @State private var idx = 0
    @State private var set = 1
    @State private var round = 1
    @State private var phaseEnd = Date()
    @State private var phaseTotal = 1
    @State private var start = Date()
    @State private var lastLog = Date()
    @State private var kcal = 0
    @State private var pending: [[String: Any]] = []
    @State private var saving = false
    @State private var confirmEnd = false

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { context in
            content(now: context.date)
                .onChange(of: context.date) { _, now in tick(now) }
        }
        .navigationBarBackButtonHidden(phase == .ready || phase == .timed || phase == .rest)
        .toolbar {
            if phase == .ready || phase == .timed || phase == .rest {
                ToolbarItem(placement: .topBarLeading) {
                    Button { confirmEnd = true } label: { Image(systemName: "xmark") }
                }
            }
        }
        .confirmationDialog(L10n.endWorkout, isPresented: $confirmEnd) {
            Button(L10n.endWorkout, role: .destructive) { router.home() }
        }
        .task { await load() }
    }

    @ViewBuilder
    private func content(now: Date) -> some View {
        switch phase {
        case .loading:
            ProgressView()
        case .error:
            Text(L10n.noConnection).font(.footnote).foregroundStyle(.secondary)
        case .done:
            VStack(spacing: 6) {
                Image(systemName: "trophy.fill").font(.title2).foregroundStyle(AvoraColors.success)
                Text(L10n.workoutFinished).font(.headline).foregroundStyle(AvoraColors.success)
                Text("\(formatSeconds(Int(lastLog.timeIntervalSince(start))))  ·  \(kcal) kcal")
                    .font(.footnote)
                if !pending.isEmpty {
                    Text(L10n.notSaved).font(.footnote).foregroundStyle(AvoraColors.rest)
                }
                Button(L10n.home) { router.home() }.tint(AvoraColors.kcal)
            }
        case .rest:
            restView(now: now)
        case .ready, .timed:
            exerciseView(now: now)
        }
    }

    private func exerciseView(now: Date) -> some View {
        let ex = plan!.exercises[idx]
        let total = plan!.exercises.count
        return ScrollView {
            VStack(spacing: 6) {
                Text(plan!.circuit
                     ? "\(L10n.round) \(round)/\(plan!.rounds) · \(L10n.exercise) \(idx + 1)/\(total)"
                     : "\(L10n.exercise) \(idx + 1)/\(total)")
                    .font(.footnote).foregroundStyle(.secondary)
                Text(ex.name).font(.headline).multilineTextAlignment(.center).lineLimit(2)
                if !plan!.circuit {
                    Text(L10n.setOf(set, ex.sets)).font(.footnote).foregroundStyle(.secondary)
                }
                Text(target(ex, now: now))
                    .font(.system(size: 26, weight: .bold, design: .rounded))
                    .foregroundStyle(phase == .timed ? AvoraColors.steps : AvoraColors.calories)
                    .monospacedDigit()
                Button {
                    action()
                } label: {
                    Label(ex.duration > 0
                          ? (phase == .timed ? L10n.finish : L10n.startTimer)
                          : L10n.setDone,
                          systemImage: ex.duration > 0 && phase != .timed ? "play.fill" : "checkmark")
                        .frame(maxWidth: .infinity)
                }
                .tint(AvoraColors.success)
                Text(formatSeconds(Int(now.timeIntervalSince(start)))).font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private func restView(now: Date) -> some View {
        let left = max(0, Int(ceil(phaseEnd.timeIntervalSince(now))))
        return VStack(spacing: 6) {
            ZStack {
                BigRing(progress: Double(left) / Double(max(1, phaseTotal)), color: AvoraColors.rest)
                VStack(spacing: 0) {
                    Text(L10n.rest).font(.footnote).foregroundStyle(.secondary)
                    Text(formatSeconds(left))
                        .font(.system(size: 30, weight: .bold, design: .rounded))
                        .foregroundStyle(AvoraColors.rest)
                        .monospacedDigit()
                }
            }
            .frame(width: 110, height: 110)
            Text(L10n.upNext(plan!.exercises[idx].name)).font(.footnote).lineLimit(1)
            Button(L10n.skipRest) { phase = .ready }
        }
    }

    // MARK: - Ablauf

    private func load() async {
        guard plan == nil else { return }
        do {
            plan = try await WatchApi.plan(id: planId, dayId: dayId, token: store.apiToken)
            if plan!.exercises.isEmpty { phase = .error; return }
            start = Date()
            lastLog = start
            phase = .ready
        } catch {
            phase = .error
        }
    }

    private func action() {
        let ex = plan!.exercises[idx]
        if phase == .ready && ex.duration > 0 {
            startPhase(.timed, seconds: ex.duration)
        } else {
            completeSet()
        }
    }

    private func startPhase(_ p: Phase, seconds: Int) {
        phase = p
        phaseTotal = max(1, seconds)
        phaseEnd = Date().addingTimeInterval(TimeInterval(seconds))
    }

    private func tick(_ now: Date) {
        guard (phase == .rest || phase == .timed), now >= phaseEnd else { return }
        WKInterfaceDevice.current().play(.stop)
        if phase == .timed { completeSet() } else { phase = .ready }
    }

    private func completeSet() {
        guard let plan else { return }
        let ex = plan.exercises[idx]
        let now = Date()
        var body: [String: Any] = [
            "exercise": ex.name,
            "totalSec": Int(now.timeIntervalSince(start)),
            "segmentSec": Int(now.timeIntervalSince(lastLog)),
            "circuit": plan.circuit,
        ]
        if ex.duration > 0 { body["durationSec"] = ex.duration } else { body["reps"] = ex.reps }
        if ex.weight > 0 { body["weightKg"] = ex.weight }
        pending.append(body)
        lastLog = now
        flush()
        WKInterfaceDevice.current().play(.success)

        let count = plan.exercises.count
        if plan.circuit {
            if idx + 1 < count {
                idx += 1
                restOrReady(plan.restEx)
            } else if round < plan.rounds {
                round += 1
                idx = 0
                restOrReady(plan.restRound)
            } else {
                phase = .done
            }
        } else if set < ex.sets {
            set += 1
            restOrReady(ex.rest)
        } else if idx + 1 < count {
            idx += 1
            set = 1
            restOrReady(ex.rest)
        } else {
            phase = .done
        }
    }

    private func restOrReady(_ seconds: Int) {
        if seconds > 0 { startPhase(.rest, seconds: seconds) } else { phase = .ready }
    }

    /// Sätze nacheinander speichern; bei Fehler bleibt der Rest liegen (nächster Satz versucht es erneut).
    private func flush() {
        guard !saving, let next = pending.first else { return }
        saving = true
        let token = store.apiToken
        Task {
            do {
                let burned = try await WatchApi.logSet(next, token: token)
                kcal += burned
                pending.removeFirst()
                saving = false
                flush()
            } catch {
                saving = false
            }
        }
    }

    private func target(_ ex: PlanExercise, now: Date) -> String {
        if ex.duration > 0 {
            let left = phase == .timed ? max(0, Int(ceil(phaseEnd.timeIntervalSince(now)))) : ex.duration
            return formatSeconds(left)
        }
        if ex.weight > 0 {
            let kg = ex.weight.formatted(.number.precision(.fractionLength(0...1)))
            return "\(ex.reps) × \(kg) kg"
        }
        return L10n.repsOnly(String(ex.reps))
    }
}

func formatSeconds(_ total: Int) -> String {
    String(format: "%d:%02d", max(0, total) / 60, max(0, total) % 60)
}
