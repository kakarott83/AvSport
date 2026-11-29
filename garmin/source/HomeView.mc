import Toybox.ActivityMonitor;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Timer;
import Toybox.WatchUi;

// Startseite: Kopplungscode bzw. Ringe wie im App-Dashboard + „Noch X kcal“.
// Tippen öffnet das Menü (Wasser, Training, Aktualisieren).
class HomeView extends WatchUi.View {

    var mStatus as String? = null;
    var mBusy as Boolean = false;
    var mPollTimer as Timer.Timer? = null;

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

        Rings.draw(dc, cx, cy, outer, ring, Rings.ratio(kcal, kcalGoal), Rings.COLOR_KCAL, Rings.TRACK_KCAL);
        Rings.draw(dc, cx, cy, outer - gap, ring, Rings.ratio(steps, stepGoal), Rings.COLOR_STEPS, Rings.TRACK_STEPS);
        Rings.draw(dc, cx, cy, outer - 2 * gap, ring, Rings.ratio(protein, proteinGoal), Rings.COLOR_PROTEIN, Rings.TRACK_PROTEIN);
        Rings.draw(dc, cx, cy, outer - 3 * gap, ring, Rings.ratio(water, waterGoal), Rings.COLOR_WATER, Rings.TRACK_WATER);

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

        // Legende wie in der App: wofür stehen die Ringe?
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
class HomeDelegate extends WatchUi.BehaviorDelegate {

    var mView as HomeView;

    function initialize(view as HomeView) {
        BehaviorDelegate.initialize();
        mView = view;
    }

    function onSelect() as Boolean {
        return openMenu();
    }

    function onTap(event as WatchUi.ClickEvent) as Boolean {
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

class HomeMenuDelegate extends WatchUi.Menu2InputDelegate {

    var mView as HomeView;

    function initialize(view as HomeView) {
        Menu2InputDelegate.initialize();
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
