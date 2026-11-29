import SwiftUI

/// Seite für kcal, Schritte oder Protein: großer Ring, Wert, Ziel, Zusatzzeile.
struct MetricDetailView: View {
    @EnvironmentObject private var store: WatchStore
    var metric: Metric

    var body: some View {
        let s = store.summary
        let info = details(s)
        VStack(spacing: 6) {
            ZStack {
                BigRing(progress: info.progress, color: info.color)
                VStack(spacing: 0) {
                    Text(info.title).font(.footnote).foregroundStyle(.secondary)
                    Text(info.value)
                        .font(.system(size: 30, weight: .bold, design: .rounded))
                        .foregroundStyle(info.color)
                        .minimumScaleFactor(0.5)
                        .lineLimit(1)
                    if !info.goal.isEmpty {
                        Text(info.goal).font(.footnote).foregroundStyle(.secondary)
                    }
                }
                .padding(18)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            if !info.extra.isEmpty {
                Text(info.extra)
                    .font(.footnote)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
            }
        }
        .padding(.horizontal, 4)
    }

    private struct Info {
        var title: String
        var value: String
        var goal: String
        var extra: String
        var progress: Double
        var color: Color
    }

    private func details(_ s: DailySummary) -> Info {
        func ratio(_ v: Int, _ g: Int) -> Double { g > 0 ? min(1, Double(v) / Double(g)) : 0 }
        switch metric {
        case .kcal:
            let left = s.kcalGoal - s.kcalEaten
            return Info(
                title: "kcal", value: s.kcalEaten.formatted(),
                goal: s.kcalGoal > 0 ? L10n.ofValue("\(s.kcalGoal.formatted()) kcal") : "",
                extra: s.kcalGoal > 0 ? (left >= 0 ? L10n.left("\(left.formatted()) kcal") : "+\((-left).formatted()) kcal") : "",
                progress: ratio(s.kcalEaten, s.kcalGoal), color: AvoraColors.kcal)
        case .steps:
            return Info(
                title: L10n.steps, value: s.steps.formatted(),
                goal: s.stepGoal > 0 ? L10n.ofValue(s.stepGoal.formatted()) : "",
                extra: L10n.stepsFromHealth,
                progress: ratio(s.steps, s.stepGoal), color: AvoraColors.steps)
        case .protein:
            let left = s.proteinGoalG - s.proteinG
            return Info(
                title: L10n.protein, value: "\(s.proteinG) g",
                goal: s.proteinGoalG > 0 ? L10n.ofValue("\(s.proteinGoalG) g") : "",
                extra: s.proteinGoalG > 0 ? (left > 0 ? L10n.left("\(left) g") : L10n.goalReached) : "",
                progress: ratio(s.proteinG, s.proteinGoalG), color: AvoraColors.protein)
        }
    }
}

/// Wasser: Ring + Mengen zum Antippen.
struct WaterDetailView: View {
    @EnvironmentObject private var store: WatchStore
    @State private var added: Int?

    var body: some View {
        let s = store.summary
        ScrollView {
            VStack(spacing: 8) {
                ZStack {
                    BigRing(progress: s.waterGoalMl > 0 ? min(1, Double(s.waterMl) / Double(s.waterGoalMl)) : 0,
                            color: AvoraColors.water)
                    VStack(spacing: 0) {
                        Text(L10n.water).font(.footnote).foregroundStyle(.secondary)
                        Text("\(liters(s.waterMl)) l")
                            .font(.system(size: 28, weight: .bold, design: .rounded))
                            .foregroundStyle(AvoraColors.water)
                        if s.waterGoalMl > 0 {
                            Text(L10n.ofValue("\(liters(s.waterGoalMl)) l")).font(.footnote).foregroundStyle(.secondary)
                        }
                    }
                }
                .frame(width: 120, height: 120)

                if let added {
                    Text(L10n.waterAdded(added)).font(.footnote).foregroundStyle(AvoraColors.success)
                }

                ForEach([250, 330, 500, 750], id: \.self) { ml in
                    Button("+\(ml) ml") {
                        store.addWater(ml)
                        added = ml
                    }
                    .tint(AvoraColors.water)
                }
            }
        }
    }
}
