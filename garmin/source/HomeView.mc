import Toybox.ActivityMonitor;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Startseite: Kopplungscode bzw. Ringe wie im App-Dashboard + „Noch X kcal“.
// Tippen öffnet das Menü (Wasser, Training, Aktualisieren).
class HomeView extends WatchUi.View {

    var mStatus as String? = null;
    var mBusy as Boolean = false;
    var mPollTimer as Timer.Timer? = null;

    // Ring-Details: welcher Ring angetippt wurde (0 kcal, 1 Schritte, 2 Protein, 3 Wasser; -1 keiner)
    var mSelected as Number = -1;
    var mSelectTimer as Timer.Timer? = null;
    // Geometrie der Ringe (aus onUpdate) für die Treffer-Erkennung
    var mCx as Number = 0;
    var mCy as Number = 0;
    var mOuter as Number = 0;
    var mGap as Number = 0;

    function initialize() {
        View.initialize();
    }

    function onShow() as Void {
        refresh();
    }

    function onHide() as Void {
        stopPolling();
    }

    // ── Netzwerk ───────────────────────────────────────────────────────────────

    function refresh() as Void {
        if (mBusy || isDemo()) {
            return;
        }
        mBusy = true;
        if (Store.token() == null) {
            mStatus = WatchUi.loadResource(Rez.Strings.Connecting) as String;
            WatchUi.requestUpdate();
            Api.post({ "action" => "pair_start", "deviceName" => WatchUi.loadResource(Rez.Strings.DeviceName) as String },
                method(:onPairStart));
        } else {
            Api.post({ "action" => "summary" }, method(:onSummary));
        }
    }

    function onPairStart(responseCode as Number, data as Dictionary or String or Null) as Void {
        mBusy = false;
        if (responseCode == 200 && data instanceof Dictionary && data["token"] != null && data["code"] != null) {
            Store.setPairing(data["token"] as String, data["code"] as String);
            mStatus = null;
            startPolling();
        } else {
            mStatus = WatchUi.loadResource(Rez.Strings.NoConnection) as String;
        }
        WatchUi.requestUpdate();
    }

    function onSummary(responseCode as Number, data as Dictionary or String or Null) as Void {
        mBusy = false;
        if (responseCode == 401) {
            // In der App entkoppelt oder Code abgelaufen → neu koppeln
            stopPolling();
            Store.reset();
            refresh();
            return;
        }
        if (responseCode == 200 && data instanceof Dictionary) {
            if (data["paired"] == true) {
                stopPolling();
                Store.saveSummary(data);
                mStatus = null;
            } else {
                startPolling(); // Code noch nicht in der App eingegeben
            }
        } else {
            mStatus = WatchUi.loadResource(Rez.Strings.NoConnection) as String;
        }
        WatchUi.requestUpdate();
    }

    // Während der Code angezeigt wird, alle 5 s nachsehen, ob er eingelöst wurde.
    function startPolling() as Void {
        if (mPollTimer == null) {
            mPollTimer = new Timer.Timer();
            (mPollTimer as Timer.Timer).start(method(:refresh), 5000, true);
        }
    }

    function stopPolling() as Void {
        if (mPollTimer != null) {
            (mPollTimer as Timer.Timer).stop();
            mPollTimer = null;
        }
    }

    // Welcher Ring liegt unter (x, y)? Auch die Legende zählt. -1 = keiner (Mitte, Rand)
    function ringAt(x as Number, y as Number) as Number {
        if (mGap <= 0) {
            return -1;
        }
        var w = System.getDeviceSettings().screenWidth;
        var h = System.getDeviceSettings().screenHeight;
        if (y >= (h * 76) / 100 && y <= (h * 94) / 100) {
            var row = y < (h * 85) / 100 ? 0 : 1;
            var col = x < (w * 53) / 100 ? 0 : 1;
            return row * 2 + col;   // 0 kcal, 1 Schritte, 2 Protein, 3 Wasser
        }
        var dx = x - mCx;
        var dy = y - mCy;
        var d = Math.sqrt(dx * dx + dy * dy).toNumber();
        for (var i = 0; i < 4; i++) {
            var r = mOuter - i * mGap;
            if ((d - r).abs() <= mGap / 2 + 2) {
                return i;
            }
        }
        return -1;
    }

    function showRing(index as Number) as Void {
        mSelected = index;
        if (mSelectTimer == null) {
            mSelectTimer = new Timer.Timer();
        } else {
            (mSelectTimer as Timer.Timer).stop();
        }
        (mSelectTimer as Timer.Timer).start(method(:clearRing), 4000, false);
        WatchUi.requestUpdate();
    }

    function clearRing() as Void {
        mSelected = -1;
        WatchUi.requestUpdate();
    }

    function isPaired() as Boolean {
        return Store.token() != null && Store.code() == null && Store.summary() != null;
    }

    // ── Zeichnen ───────────────────────────────────────────────────────────────

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var w = dc.getWidth();
        var h = dc.getHeight();
        var code = Store.code();

        Ui.drawLogo(dc);
        if (code != null) {
            drawPairing(dc, w, h, code);
        } else if (Store.summary() != null) {
            drawRings(dc, w, h, Store.summary() as Dictionary);
        }

        if (mStatus != null) {
            dc.setColor(0xFF9100, Graphics.COLOR_TRANSPARENT);
            dc.drawText(w / 2, (h * 70) / 100, Graphics.FONT_XTINY, mStatus as String, Graphics.TEXT_JUSTIFY_CENTER);
        }
    }

    function drawPairing(dc as Graphics.Dc, w as Number, h as Number, code as String) as Void {
        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, (h * 22) / 100, Graphics.FONT_SMALL, WatchUi.loadResource(Rez.Strings.PairTitle) as String,
            Graphics.TEXT_JUSTIFY_CENTER);
        // Textschrift statt FONT_NUMBER_*: Zahlen-Schriften enthalten nur Ziffern.
        var shown = code.length() == 6 ? code.substring(0, 3) + " " + code.substring(3, 6) : code;
        dc.setColor(0x00E5FF, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, h / 2, Graphics.FONT_LARGE, shown, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        Ui.drawWrapped(dc, w / 2, (h * 64) / 100, (w * 70) / 100, WatchUi.loadResource(Rez.Strings.PairHint) as String,
            Graphics.FONT_XTINY);
    }

    function drawRings(dc as Graphics.Dc, w as Number, h as Number, s as Dictionary) as Void {
        var today = Store.isToday(s);
        var kcal = today ? Store.toNumber(s["kcalEaten"]) : 0;
        var kcalGoal = Store.toNumber(s["kcalGoal"]);
        var protein = today ? Store.toNumber(s["proteinG"]) : 0;
        var proteinGoal = Store.toNumber(s["proteinGoalG"]);
        var water = today ? Store.toNumber(s["waterMl"]) : 0;
        var waterGoal = Store.toNumber(s["waterGoalMl"]);

        // Schritte zählt die Uhr selbst
        var steps = 0;
        var stepGoal = 0;
        var info = ActivityMonitor.getInfo();
        if (info != null) {
            steps = info.steps != null ? info.steps as Number : 0;
            stepGoal = info.stepGoal != null ? info.stepGoal as Number : 0;
        }

        var cx = w / 2;
        var cy = (h * 47) / 100;
        var outer = (w * 31) / 100;
        var ring = w / 28;      // Ringbreite
        var gap = ring + 3;
        mCx = cx;
        mCy = cy;
        mOuter = outer;
        mGap = gap;

        Rings.draw(dc, cx, cy, outer, ring, Rings.ratio(kcal, kcalGoal), Rings.COLOR_KCAL, Rings.TRACK_KCAL);
        Rings.draw(dc, cx, cy, outer - gap, ring, Rings.ratio(steps, stepGoal), Rings.COLOR_STEPS, Rings.TRACK_STEPS);
        Rings.draw(dc, cx, cy, outer - 2 * gap, ring, Rings.ratio(protein, proteinGoal), Rings.COLOR_PROTEIN, Rings.TRACK_PROTEIN);
        Rings.draw(dc, cx, cy, outer - 3 * gap, ring, Rings.ratio(water, waterGoal), Rings.COLOR_WATER, Rings.TRACK_WATER);

        // Ring angetippt → dessen Stand in der Mitte statt „Noch X kcal“
        if (mSelected >= 0) {
            var labels = ["kcal", WatchUi.loadResource(Rez.Strings.Steps), WatchUi.loadResource(Rez.Strings.Protein),
                WatchUi.loadResource(Rez.Strings.Water)];
            var colors = [Rings.COLOR_KCAL, Rings.COLOR_STEPS, Rings.COLOR_PROTEIN, Rings.COLOR_WATER];
            var value;
            var unit;
            if (mSelected == 0) {
                value = kcal.format("%d"); unit = kcalGoal > 0 ? "/ " + kcalGoal.format("%d") : "";
            } else if (mSelected == 1) {
                value = steps.format("%d"); unit = stepGoal > 0 ? "/ " + stepGoal.format("%d") : "";
            } else if (mSelected == 2) {
                value = protein.format("%d") + " g"; unit = proteinGoal > 0 ? "/ " + proteinGoal.format("%d") + " g" : "";
            } else {
                value = Store.liters(water) + " l"; unit = waterGoal > 0 ? "/ " + Store.liters(waterGoal) + " l" : "";
            }
            var color = colors[mSelected] as Number;
            dc.setColor(color, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, cy - (h * 6) / 100, Graphics.FONT_XTINY, labels[mSelected] as String,
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, cy + (h * 1) / 100, Graphics.FONT_SMALL, value,
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
            dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, cy + (h * 7) / 100, Graphics.FONT_XTINY, unit,
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
            drawLegend(dc, w, h);
            return;
        }

        // Mitte: „NOCH / 1234 / kcal“ wie in der App
        var remaining = kcalGoal - kcal;
        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy - (h * 6) / 100, Graphics.FONT_XTINY, WatchUi.loadResource(Rez.Strings.Remaining) as String,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(remaining < 0 ? 0xF44336 : Rings.COLOR_KCAL, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy + (h * 1) / 100, Graphics.FONT_SMALL, (remaining < 0 ? 0 : remaining).format("%d"),
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy + (h * 7) / 100, Graphics.FONT_XTINY, "kcal",
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);

        drawLegend(dc, w, h);
    }

    // Legende wie in der App: wofür stehen die Ringe?
    function drawLegend(dc as Graphics.Dc, w as Number, h as Number) as Void {
        var y1 = (h * 81) / 100;
        var y2 = (h * 89) / 100;
        drawLegendItem(dc, (w * 32) / 100, y1, Rings.COLOR_KCAL, "kcal");
        drawLegendItem(dc, (w * 58) / 100, y1, Rings.COLOR_STEPS, WatchUi.loadResource(Rez.Strings.Steps) as String);
        drawLegendItem(dc, (w * 32) / 100, y2, Rings.COLOR_PROTEIN, WatchUi.loadResource(Rez.Strings.Protein) as String);
        drawLegendItem(dc, (w * 58) / 100, y2, Rings.COLOR_WATER, WatchUi.loadResource(Rez.Strings.Water) as String);
    }

    // Farbpunkt + Text, linksbündig ab x
    function drawLegendItem(dc as Graphics.Dc, x as Number, y as Number, color as Number, label as String) as Void {
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x, y, 6);
        dc.setColor(0xCCCCCC, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x + 12, y, Graphics.FONT_XTINY, label, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }
}

// Tippen / START: Menü mit Wasser, Training, Aktualisieren.
class HomeDelegate extends PageDelegate {

    var mView as HomeView;

    function initialize(view as HomeView) {
        PageDelegate.initialize();
        mView = view;
    }

    // Auf der Startseite: Logo-Tipp ignorieren (verhindert, dass der Tipp, der
    // gerade zurückgeführt hat, hier gleich wieder das Menü öffnet).
    function goHome() as Boolean {
        return true;
    }

    // Zurück-Taste / Wischen: Widget normal verlassen
    function onKey(event as WatchUi.KeyEvent) as Boolean {
        if (event.getKey() == WatchUi.KEY_ESC) {
            return false;
        }
        return PageDelegate.onKey(event);
    }

    function onSwipe(event as WatchUi.SwipeEvent) as Boolean {
        return false;
    }

    function onAction() as Boolean {
        return openMenu();
    }

    // Tippen auf einen Ring → dessen Stand; sonst (Mitte, Legende) → Menü
    function onTap(event as WatchUi.ClickEvent) as Boolean {
        if (Ui.isLogoTap(event)) {
            return true;
        }
        if (mView.isPaired()) {
            var xy = event.getCoordinates();
            var ring = mView.ringAt(xy[0], xy[1]);
            if (ring >= 0) {
                mView.showRing(ring);
                return true;
            }
        }
        return openMenu();
    }

    function openMenu() as Boolean {
        if (!mView.isPaired()) {
            mView.refresh();
            return true;
        }
        var s = Store.summary() as Dictionary;
        var waterGoal = Store.toNumber(s["waterGoalMl"]);
        var water = Store.isToday(s) ? Store.toNumber(s["waterMl"]) : 0;
        var waterSub = Store.liters(water) + (waterGoal > 0 ? " / " + Store.liters(waterGoal) : "") + " l";

        var menu = new DarkMenu(WatchUi.loadResource(Rez.Strings.AppName) as String);
        menu.addItem(new DarkMenuItem(:water, WatchUi.loadResource(Rez.Strings.Water) as String, waterSub, Rings.COLOR_WATER));
        menu.addItem(new DarkMenuItem(:training, WatchUi.loadResource(Rez.Strings.Training) as String,
            WatchUi.loadResource(Rez.Strings.TrainingSub) as String, Rings.COLOR_KCAL));
        menu.addItem(new DarkMenuItem(:refresh, WatchUi.loadResource(Rez.Strings.Refresh) as String, null, Rings.MUTED));
        WatchUi.pushView(menu, new HomeMenuDelegate(mView), WatchUi.SLIDE_UP);
        return true;
    }
}

class HomeMenuDelegate extends DarkMenuDelegate {

    var mView as HomeView;

    function initialize(view as HomeView) {
        DarkMenuDelegate.initialize(1);
        mView = view;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        var id = item.getId();
        if (id == :water) {
            var view = new WaterView();
            WatchUi.switchToView(view, new WaterDelegate(view), WatchUi.SLIDE_LEFT);
        } else if (id == :training) {
            var view = new PlansLoadingView();
            WatchUi.switchToView(view, new LogoDelegate(), WatchUi.SLIDE_LEFT);
        } else {
            WatchUi.popView(WatchUi.SLIDE_DOWN);
            mView.refresh();
        }
    }
}
