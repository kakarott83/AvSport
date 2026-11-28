import SwiftUI

struct HomeView: View {
    @EnvironmentObject private var store: WatchStore
    var onOpenWorkout: () -> Void

    var body: some View {
        let s = store.summary
        ScrollView {
            VStack(spacing: 10) {
                Text(L10n.today)
                    .font(.footnote)
                    .foregroundStyle(.secondary)

                HStack(spacing: 10) {
                    RingValue(
                        progress: ratio(s.kcalEaten, s.kcalGoal),
                        color: AvoraColors.calories,
                        value: s.kcalEaten.formatted(),
                        label: s.kcalGoal > 0 ? L10n.ofKcal(s.kcalGoal.formatted()) : L10n.kcal
                    )
                    RingValue(
                        progress: ratio(s.waterMl, s.waterGoalMl),
                        color: AvoraColors.water,
                        value: liters(s.waterMl),
                        label: s.waterGoalMl > 0 ? L10n.ofLiters(liters(s.waterGoalMl)) : L10n.liters
                    )
                }

                if let workout = store.workout {
                    Button(action: onOpenWorkout) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(L10n.workoutRunning).font(.headline)
                            Text(workout.exercise).font(.footnote).lineLimit(1)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .tint(AvoraColors.primary)
                }

                Button(L10n.addWater(250)) { store.addWater(250) }
                Button(L10n.addWater(500)) { store.addWater(500) }

                if s.kcalGoal == 0 && s.waterGoalMl == 0 {
                    Text(L10n.enableOnPhone)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                } else if !store.phoneReachable {
                    Text(L10n.phoneNotConnected)
                        .font(.footnote)
                        .foregroundStyle(AvoraColors.rest)
                        .multilineTextAlignment(.center)
                }
            }
            .padding(.horizontal, 4)
        }
    }

    private func ratio(_ value: Int, _ goal: Int) -> Double {
        goal > 0 ? min(1, max(0, Double(value) / Double(goal))) : 0
    }

    private func liters(_ ml: Int) -> String {
        (Double(ml) / 1000).formatted(.number.precision(.fractionLength(1)))
    }
}

struct RingValue: View {
    var progress: Double
    var color: Color
    var value: String
    var label: String

    var body: some View {
        ZStack {
            Circle().stroke(AvoraColors.track, lineWidth: 5)
            Circle()
                .trim(from: 0, to: progress)
                .stroke(color, style: StrokeStyle(lineWidth: 5, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text(value)
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(color)
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                Text(label)
                    .font(.system(size: 9))
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
            }
            .padding(8)
        }
        .frame(width: 74, height: 74)
    }
}
