import SwiftUI

/// Startseite wie in der Garmin-App: vier Kreise (kcal übrig, Schritte, Protein,
/// Wasser) im 2-1-2-Raster, Training als Kreis in der Mitte. Jeder Kreis öffnet
/// seine Seite.
struct HomeView: View {
    @EnvironmentObject private var store: WatchStore
    @EnvironmentObject private var router: Router

    var body: some View {
        let s = store.summary
        GeometryReader { geo in
            let size = min(geo.size.width, geo.size.height)
            let r = size * 0.19          // Kreisradius
            let dx = size * 0.25
            let dy = size * 0.25
            let cx = geo.size.width / 2
            let cy = geo.size.height / 2 + size * 0.04
            let remaining = max(0, s.kcalGoal - s.kcalEaten)

            ZStack {
                CircleTile(progress: ratio(s.kcalEaten, s.kcalGoal), color: AvoraColors.kcal,
                           value: remaining.formatted(), label: L10n.kcalLeft, radius: r)
                    .position(x: cx - dx, y: cy - dy)
                    .onTapGesture { router.open(.metric(.kcal)) }

                CircleTile(progress: ratio(s.steps, s.stepGoal), color: AvoraColors.steps,
                           value: compact(s.steps), label: L10n.steps, radius: r)
                    .position(x: cx + dx, y: cy - dy)
                    .onTapGesture { router.open(.metric(.steps)) }

                CircleTile(progress: ratio(s.proteinG, s.proteinGoalG), color: AvoraColors.protein,
                           value: "\(s.proteinG) g", label: L10n.protein, radius: r)
                    .position(x: cx - dx, y: cy + dy)
                    .onTapGesture { router.open(.metric(.protein)) }

                CircleTile(progress: ratio(s.waterMl, s.waterGoalMl), color: AvoraColors.water,
                           value: "\(liters(s.waterMl)) l", label: L10n.water, radius: r)
                    .position(x: cx + dx, y: cy + dy)
                    .onTapGesture { router.open(.water) }

                TrainingTile(radius: r)
                    .position(x: cx, y: cy)
                    .onTapGesture { router.open(.plans) }

                if store.workout != nil {
                    // Läuft ein Training auf dem iPhone: oben antippbar
                    Text(L10n.workoutRunning)
                        .font(.system(size: 11, weight: .semibold))
                        .padding(.horizontal, 8).padding(.vertical, 3)
                        .background(Capsule().fill(AvoraColors.primary))
                        .position(x: cx, y: size * 0.06)
                        .onTapGesture { router.open(.live) }
                }
            }
        }
        .ignoresSafeArea(edges: .bottom)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) { LogoMark() }
        }
    }

    private func ratio(_ value: Int, _ goal: Int) -> Double {
        goal > 0 ? min(1, max(0, Double(value) / Double(goal))) : 0
    }

    private func compact(_ steps: Int) -> String {
        steps >= 10000 ? "\(steps / 1000)k" : steps.formatted()
    }
}

func liters(_ ml: Int) -> String {
    (Double(ml) / 1000).formatted(.number.precision(.fractionLength(1)))
}

/// Ein Kreis: Fortschrittsring, Wert, Beschriftung.
struct CircleTile: View {
    var progress: Double
    var color: Color
    var value: String
    var label: String
    var radius: CGFloat

    var body: some View {
        let width = radius / 3.2
        ZStack {
            Circle().stroke(color.opacity(0.18), lineWidth: width)
            Circle()
                .trim(from: 0, to: progress)
                .stroke(color, style: StrokeStyle(lineWidth: width, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: -1) {
                Text(value)
                    .font(.system(size: radius * 0.48, weight: .bold, design: .rounded))
                    .foregroundStyle(color)
                    .minimumScaleFactor(0.5)
                    .lineLimit(1)
                Text(label)
                    .font(.system(size: radius * 0.28))
                    .foregroundStyle(.secondary)
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
            }
            .padding(width + 2)
        }
        .frame(width: radius * 2, height: radius * 2)
        .contentShape(Circle())
    }
}

/// Training-Kreis in der Mitte: gefüllt, Hantel + „Training“.
struct TrainingTile: View {
    var radius: CGFloat

    var body: some View {
        ZStack {
            Circle().fill(AvoraColors.training)
            Circle().stroke(AvoraColors.calories, lineWidth: radius / 5)
            VStack(spacing: 0) {
                Image(systemName: "dumbbell.fill")
                    .font(.system(size: radius * 0.5, weight: .semibold))
                Text(L10n.training)
                    .font(.system(size: radius * 0.28, weight: .semibold))
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
            }
            .foregroundStyle(.white)
            .padding(radius / 4)
        }
        .frame(width: radius * 2, height: radius * 2)
        .contentShape(Circle())
    }
}

/// Großer Fortschrittsring für die Detailseiten.
struct BigRing: View {
    var progress: Double
    var color: Color

    var body: some View {
        ZStack {
            Circle().stroke(color.opacity(0.18), lineWidth: 12)
            Circle()
                .trim(from: 0, to: progress)
                .stroke(color, style: StrokeStyle(lineWidth: 12, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
    }
}
