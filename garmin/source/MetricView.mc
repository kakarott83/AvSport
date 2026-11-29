import Toybox.ActivityMonitor;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Detail-Seite für kcal, Schritte oder Protein (wie die Wasser-Seite):
// großer Ring, Wert, Ziel und eine Zusatzzeile. Logo/Zurück → Startseite.
class MetricView extends WatchUi.View {

    enum Kind { KCAL, STEPS, PROTEIN }

    var mKind as Kind;

    function initialize(kind as Kind) {
        View.initialize();
        mKind = kind;
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = (h * 49) / 100;
        Ui.drawLogo(dc);

        var s = Store.summary();
        var today = s != null && Store.isToday(s as Dictionary);

        var title;
        var value;
        var goalLine = "";
        var extra = "";
        var progress = 0.0;
        var color;
        var track;

        if (mKind == KCAL) {
            var kcal = today ? Store.toNumber((s as Dictionary)["kcalEaten"]) : 0;
            var goal = s != null ? Store.toNumber((s as Dictionary)["kcalGoal"]) : 0;
            title = "kcal";
            value = kcal.format("%d");
            color = Rings.COLOR_KCAL;
            track = Rings.TRACK_KCAL;
            progress = Rings.ratio(kcal, goal);
            if (goal > 0) {
                goalLine = of() + " " + goal.format("%d") + " kcal";
                var left = goal - kcal;
                extra = left >= 0 ? leftText(left.format("%d") + " kcal") : "+" + (-left).format("%d") + " kcal";
            }
        } else if (mKind == PROTEIN) {
            var protein = today ? Store.toNumber((s as Dictionary)["proteinG"]) : 0;
            var goal = s != null ? Store.toNumber((s as Dictionary)["proteinGoalG"]) : 0;
            title = WatchUi.loadResource(Rez.Strings.Protein) as String;
            value = protein.format("%d") + " g";
            color = Rings.COLOR_PROTEIN;
            track = Rings.TRACK_PROTEIN;
            progress = Rings.ratio(protein, goal);
            if (goal > 0) {
                goalLine = of() + " " + goal.format("%d") + " g";
                var left = goal - protein;
                extra = left > 0 ? leftText(left.format("%d") + " g") : WatchUi.loadResource(Rez.Strings.GoalReached) as String;
            }
        } else {
            // Schritte, Strecke und Aktiv-Minuten zählt die Uhr selbst
            var steps = 0;
            var goal = 0;
            var info = ActivityMonitor.getInfo();
            if (info != null) {
                steps = info.steps != null ? info.steps as Number : 0;
                goal = info.stepGoal != null ? info.stepGoal as Number : 0;
                var parts = [] as Array<String>;
                if (info.distance != null) {
                    parts.add(Store.decimal((info.distance as Number) / 100000.0) + " km");
                }
                if (info has :activeMinutesDay && info.activeMinutesDay != null) {
                    parts.add((info.activeMinutesDay.total as Number).format("%d") + " "
                        + (WatchUi.loadResource(Rez.Strings.ActiveMin) as String));
                }
                for (var i = 0; i < parts.size(); i++) {
                    extra += (i > 0 ? " · " : "") + (parts[i] as String);
                }
                // Passt die Zeile nicht in den sichtbaren Bereich → nur die Strecke
                if (parts.size() > 1 && dc.getTextWidthInPixels(extra, Graphics.FONT_XTINY) > (w * 54) / 100) {
                    extra = parts[0] as String;
                }
            }
            title = WatchUi.loadResource(Rez.Strings.Steps) as String;
            value = steps.format("%d");
            color = Rings.COLOR_STEPS;
            track = Rings.TRACK_STEPS;
            progress = Rings.ratio(steps, goal);
            if (goal > 0) {
                goalLine = of() + " " + goal.format("%d");
            }
        }

        Rings.draw(dc, cx, cy, (w * 30) / 100, w / 16, progress, color as Number, track as Number);

        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy - (h * 14) / 100, Graphics.FONT_XTINY, title as String,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(color as Number, Graphics.COLOR_TRANSPARENT);
        var fit = Ui.fitText(dc, value as String, (w * 50) / 100, [Graphics.FONT_LARGE, Graphics.FONT_MEDIUM]);
        dc.drawText(cx, cy - (h * 2) / 100, fit[0] as Graphics.FontType, fit[1] as String,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        if (goalLine.length() > 0) {
            dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, cy + (h * 10) / 100, Graphics.FONT_XTINY, goalLine,
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        }
        if (extra.length() > 0) {
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            var e = Ui.fitText(dc, extra, (w * 54) / 100, [Graphics.FONT_XTINY]);
            dc.drawText(cx, (h * 85) / 100, Graphics.FONT_XTINY, e[1] as String, Graphics.TEXT_JUSTIFY_CENTER);
        }
    }

    // „Noch 910 kcal“ / „910 kcal left“
    function leftText(amount as String) as String {
        return Lang.format(WatchUi.loadResource(Rez.Strings.LeftFormat) as String, [amount]);
    }

    function of() as String {
        return WatchUi.loadResource(Rez.Strings.Of) as String;
    }
}

// Logo / Zurück → Startseite; Tippen auf die Fläche hat keine Aktion.
class MetricDelegate extends PageDelegate {
    function initialize() {
        PageDelegate.initialize();
    }
}
