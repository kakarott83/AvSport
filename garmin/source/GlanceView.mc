import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Glance (Widget-Liste): Titel, „910 kcal übrig · 1,5 l“ und zwei dünne Balken
// (kcal grün, Wasser blau) — Werte aus dem Cache, aktualisiert vom Hintergrund-Dienst.
(:glance)
class AvoraGlanceView extends WatchUi.GlanceView {

    function initialize() {
        GlanceView.initialize();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        // Der Zeichenbereich ist breiter als der sichtbare Teil des runden Displays
        var w = (dc.getWidth() * 78) / 100;
        var h = dc.getHeight();
        var font = Graphics.FONT_GLANCE;

        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(0, h / 5, font, WatchUi.loadResource(Rez.Strings.AppName) as String,
            Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);

        var s = Store.summary();
        if (Store.token() == null || Store.code() != null || s == null) {
            dc.setColor(0x8A8A8A, Graphics.COLOR_TRANSPARENT);
            dc.drawText(0, (h * 3) / 5, font, WatchUi.loadResource(Rez.Strings.PairTitle) as String,
                Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
            return;
        }

        var today = Store.isToday(s);
        var kcal = today ? Store.toNumber(s["kcalEaten"]) : 0;
        var kcalGoal = Store.toNumber(s["kcalGoal"]);
        var water = today ? Store.toNumber(s["waterMl"]) : 0;
        var waterGoal = Store.toNumber(s["waterGoalMl"]);

        // „910 kcal übrig · 1,5 l“ — passt es nicht, ohne Wasser
        var kcalText = kcalGoal > 0
            ? (kcalGoal - kcal > 0 ? kcalGoal - kcal : 0).format("%d") + " " + (WatchUi.loadResource(Rez.Strings.KcalLeft) as String)
            : kcal.format("%d") + " kcal";
        var line = kcalText + " · " + Store.liters(water) + " l";
        if (dc.getTextWidthInPixels(line, font) > w) {
            line = kcalText;
        }
        dc.setColor(0x22C55E, Graphics.COLOR_TRANSPARENT);
        dc.drawText(0, (h * 3) / 5, font, line, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);

        // Zwei Balken nebeneinander: kcal (grün) | Wasser (blau)
        var barY = h - 6;
        var half = (w - 8) / 2;
        drawBar(dc, 0, barY, half, kcalGoal > 0 ? kcal.toFloat() / kcalGoal : 0.0, 0x22C55E, 0x1A2A2A);
        drawBar(dc, half + 8, barY, half, waterGoal > 0 ? water.toFloat() / waterGoal : 0.0, 0x29B6F6, 0x0A1F28);
    }

    function drawBar(dc as Graphics.Dc, x as Number, y as Number, width as Number, progress as Float,
            color as Number, track as Number) as Void {
        dc.setColor(track, Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(x, y, width, 5, 2);
        var p = progress > 1.0 ? 1.0 : progress;
        if (p > 0.0) {
            dc.setColor(color, Graphics.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(x, y, (width * p).toNumber() + 1, 5, 2);
        }
    }
}
