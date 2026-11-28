import SwiftUI
import WatchKit

struct WorkoutView: View {
    @EnvironmentObject private var store: WatchStore
    var workout: WorkoutState
    var onShowHome: () -> Void

    var body: some View {
        Group {
            if workout.finished {
                FinishedView(workout: workout)
            } else {
                // Sekundentakt nur für die Pausen-Anzeige
                TimelineView(.periodic(from: .now, by: 1)) { context in
                    let remaining = Int(ceil(workout.restEndDate.timeIntervalSince(context.date)))
                    if workout.restEndsAt > 0 && remaining > 0 {
                        RestView(workout: workout, remaining: remaining)
                    } else {
                        ExerciseView(workout: workout)
                    }
                }
            }
        }
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button(action: onShowHome) { Image(systemName: "house") }
            }
        }
        // Pause zu Ende → vibrieren (nur wenn die Pause hier mitgelaufen ist)
        .task(id: workout.restEndsAt) {
            let wait = workout.restEndDate.timeIntervalSinceNow
            guard workout.restEndsAt > 0, wait > 0 else { return }
            try? await Task.sleep(nanoseconds: UInt64(wait * 1_000_000_000))
            if !Task.isCancelled { WKInterfaceDevice.current().play(.stop) }
        }
    }
}

private struct ExerciseView: View {
    @EnvironmentObject private var store: WatchStore
    var workout: WorkoutState

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                Text(progressLabel)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                Text(workout.exercise.isEmpty ? L10n.freeWorkout : workout.exercise)
                    .font(.headline)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
                if !targetLabel.isEmpty {
                    Text(targetLabel)
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(AvoraColors.calories)
                }
                Button {
                    store.sendWorkoutCommand(WatchPaths.workoutSetDone)
                } label: {
                    Label(L10n.setDone, systemImage: "checkmark")
                        .frame(maxWidth: .infinity)
                }
                .tint(AvoraColors.success)

                if !workout.isCircuit && workout.exerciseIndex + 1 < workout.exerciseCount {
                    Button {
                        store.sendWorkoutCommand(WatchPaths.workoutNext)
                    } label: {
                        VStack(spacing: 1) {
                            Text(L10n.nextExercise)
                            if !workout.nextExercise.isEmpty {
                                Text(workout.nextExercise).font(.footnote).foregroundStyle(.secondary).lineLimit(1)
                            }
                        }
                        .frame(maxWidth: .infinity)
                    }
                }
                if workout.kcal > 0 {
                    Text(L10n.kcalBurned(workout.kcal))
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
        }
    }

    private var progressLabel: String {
        if workout.isCircuit && workout.totalRounds > 0 { return L10n.roundOf(workout.round, workout.totalRounds) }
        if workout.targetSets > 0 { return L10n.setOf(workout.setNumber, workout.targetSets) }
        return L10n.setN(workout.setNumber)
    }

    private var targetLabel: String {
        if workout.targetDurationSec > 0 { return formatSeconds(workout.targetDurationSec) }
        if !workout.weight.isEmpty && !workout.reps.isEmpty { return L10n.repsAtWeight(workout.reps, workout.weight) }
        if !workout.reps.isEmpty { return L10n.repsOnly(workout.reps) }
        return ""
    }
}

private struct RestView: View {
    @EnvironmentObject private var store: WatchStore
    var workout: WorkoutState
    var remaining: Int

    var body: some View {
        let total = max(1, workout.restTotalSec)
        VStack(spacing: 6) {
            ZStack {
                Circle().stroke(AvoraColors.track, lineWidth: 6)
                Circle()
                    .trim(from: 0, to: Double(remaining) / Double(total))
                    .stroke(AvoraColors.rest, style: StrokeStyle(lineWidth: 6, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                VStack(spacing: 0) {
                    Text(L10n.rest).font(.footnote).foregroundStyle(.secondary)
                    Text(formatSeconds(remaining))
                        .font(.system(size: 30, weight: .bold, design: .rounded))
                        .foregroundStyle(AvoraColors.rest)
                        .monospacedDigit()
                }
            }
            .frame(width: 110, height: 110)

            if !workout.nextExercise.isEmpty {
                Text(L10n.upNext(workout.nextExercise))
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
            Button(L10n.skipRest) { store.sendWorkoutCommand(WatchPaths.workoutSkipRest) }
        }
    }
}

private struct FinishedView: View {
    var workout: WorkoutState

    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: "trophy.fill").font(.title).foregroundStyle(AvoraColors.success)
            Text(L10n.workoutFinished).font(.headline).foregroundStyle(AvoraColors.success)
            if workout.kcal > 0 {
                Text(L10n.kcalBurned(workout.kcal)).font(.footnote).foregroundStyle(.secondary)
            }
            Text(L10n.finishOnPhone)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        }
    }
}

private func formatSeconds(_ total: Int) -> String {
    String(format: "%d:%02d", total / 60, total % 60)
}
