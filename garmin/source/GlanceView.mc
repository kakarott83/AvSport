import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Glance (Widget-Liste): „AvoraSport · 1.234/2.100 kcal · 1,2 l“ aus dem Cache.
(:glance)
class AvoraGlanceView extends WatchUi.GlanceView {

    function initialize() {
        GlanceView.initialize();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        var h = dc.getHeight();
        dc.drawText(0, h / 4, Graphics.FONT_GLANCE, WatchUi.loadResource(Rez.Strings.AppName) as String,
            Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);

        var line = "";
        var s = Store.summary();
        if (Store.token() == null || Store.code() != null) {
            line = WatchUi.loadResource(Rez.Strings.PairTitle) as String;
        } else if (s != null && Store.isToday(s)) {
            var kcal = Store.toNumber(s["kcalEaten"]);
            var goal = Store.toNumber(s["kcalGoal"]);
            line = goal > 0 ? kcal.format("%d") + "/" + goal.format("%d") + " kcal" : kcal.format("%d") + " kcal";
            line += "  ·  " + Store.liters(Store.toNumber(s["waterMl"])) + " l";
        } else {
            line = "–";
        }

        dc.setColor(0x00E5FF, Graphics.COLOR_TRANSPARENT);
        dc.drawText(0, (h * 3) / 4, Graphics.FONT_GLANCE_NUMBER, line,
            Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }
}
