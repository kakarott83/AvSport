import Toybox.ActivityMonitor;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Startseite: Kopplungscode bzw. vier Kreise (kcal, Schritte, Protein, Wasser)
// im 2×2-Raster + Training-Knopf in der Mitte. Jeder Kreis ist antippbar:
// kcal/Schritte/Protein zeigen kurz das Ziel, Wasser öffnet die Wasser-Seite,
// der Mittel-Knopf die Trainingspläne. START öffnet das Menü.
class HomeView extends WatchUi.View {

    var mStatus as String? = null;
    var mBusy as Boolean = false;
    var mPollTimer as Timer.Timer? = null;

    // Kreis mit eingeblendetem Ziel (0 kcal, 1 Schritte, 2 Protein, 3 Wasser; -1 keiner)
    var mSelected as Number = -1;
    var mSelectTimer as Timer.Timer? = null;

    // Kreise: Mittelpunkte relativ zur Bildschirmmitte, Radius (aus onUpdate, für Treffer)
    var mTileX as Array = [0, 0, 0, 0];
    var mTileY as Array = [0, 0, 0, 0];
    var mTileR as Number = 0;
    var mCx as Number = 0;
    var mCy as Number = 0;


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

    // Was liegt unter (x, y)? 0–3 = Kreis, 4 = Training-Knopf, -1 = nichts
    function hitAt(x as Number, y as Number) as Number {
        if (mTileR <= 0) {
            return -1;
        }
        // Training-Kreis in der Mitte zuerst (liegt zwischen den anderen)
        if (dist(x, y, mCx, mCy) <= mTileR + 6) {
            return 4;
        }
        for (var i = 0; i < 4; i++) {
            if (dist(x, y, mTileX[i] as Number, mTileY[i] as Number) <= mTileR + 8) {
                return i;
            }
        }
        return -1;
    }

    function dist(x1 as Number, y1 as Number, x2 as Number, y2 as Number) as Number {
        var dx = x1 - x2;
        var dy = y1 - y2;
        return Math.sqrt(dx * dx + dy * dy).toNumber();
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

        // 2×2-Raster um die Bildschirmmitte
        // 2-1-2: vier Kreise in den Ecken, Training in der Mitte
        mCx = w / 2;
        mCy = (h * 54) / 100;
        var dx = (w * 26) / 100;
        var dy = (h * 20) / 100;
        mTileR = (w * 14) / 100;
        mTileX = [mCx - dx, mCx + dx, mCx - dx, mCx + dx];
        mTileY = [mCy - dy, mCy - dy, mCy + dy, mCy + dy];

        var remaining = kcalGoal - kcal;
        var stepsText = steps >= 10000 ? (steps / 1000).format("%d") + "k" : steps.format("%d");

        // kcal: „910 / übrig“, angetippt „1340 / von 2250“
        drawTile(dc, 0, Rings.ratio(kcal, kcalGoal), Rings.COLOR_KCAL, Rings.TRACK_KCAL,
            mSelected == 0 ? kcal.format("%d") : (remaining < 0 ? 0 : remaining).format("%d"),
            mSelected == 0 ? goalText(kcalGoal.format("%d"), kcalGoal) : kcalLabel(dc));
        drawTile(dc, 1, Rings.ratio(steps, stepGoal), Rings.COLOR_STEPS, Rings.TRACK_STEPS,
            stepsText,
            mSelected == 1 ? goalText(stepGoal.format("%d"), stepGoal) : WatchUi.loadResource(Rez.Strings.Steps) as String);
        drawTile(dc, 2, Rings.ratio(protein, proteinGoal), Rings.COLOR_PROTEIN, Rings.TRACK_PROTEIN,
            protein.format("%d") + " g",
            mSelected == 2 ? goalText(proteinGoal.format("%d") + " g", proteinGoal) : WatchUi.loadResource(Rez.Strings.Protein) as String);
        drawTile(dc, 3, Rings.ratio(water, waterGoal), Rings.COLOR_WATER, Rings.TRACK_WATER,
            Store.liters(water) + " l", WatchUi.loadResource(Rez.Strings.Water) as String);

        drawTrainingButton(dc);
    }

    // Nutzbare Textbreite im Kreis auf Höhe `offset` über/unter der Mitte (ohne Ring)
    function innerWidth(offset as Number) as Number {
        var r = mTileR - mTileR / 6 - 2;
        return (2 * Math.sqrt(r * r - offset * offset)).toNumber();
    }

    // „kcal übrig“ — passt es nicht in den Kreis, nur „kcal“
    function kcalLabel(dc as Graphics.Dc) as String {
        var label = WatchUi.loadResource(Rez.Strings.KcalLeft) as String;
        return dc.getTextWidthInPixels(label, Graphics.FONT_XTINY) <= innerWidth(18) ? label : "kcal";
    }

    function goalText(goal as String, goalValue as Number) as String {
        return goalValue > 0 ? (WatchUi.loadResource(Rez.Strings.Of) as String) + " " + goal : "–";
    }

    // Ein Kreis: Fortschrittsring + Wert + Beschriftung
    function drawTile(dc as Graphics.Dc, i as Number, progress as Float, color as Number, track as Number,
            value as String, label as String) as Void {
        var x = mTileX[i] as Number;
        var y = mTileY[i] as Number;
        Rings.draw(dc, x, y, mTileR, mTileR / 6, progress, color, track);

        var fit = Ui.fitText(dc, value, innerWidth(10), [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY]);
        dc.setColor(mSelected == i ? Graphics.COLOR_WHITE : color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y - 9, fit[0] as Graphics.FontType, fit[1] as String,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        var sub = Ui.fitText(dc, label, innerWidth(18), [Graphics.FONT_XTINY]);
        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y + 18, Graphics.FONT_XTINY, sub[1] as String,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // Training-Kreis in der Mitte: gefüllt, Hantel + „Training“
    function drawTrainingButton(dc as Graphics.Dc) as Void {
        var r = mTileR;
        dc.setColor(0x0E3B2A, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(mCx, mCy, r);
        dc.setPenWidth(r / 6);
        dc.setColor(0x00E5FF, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(mCx, mCy, r);
        dc.setPenWidth(1);

        // Hantel
        var cy = mCy - 10;
        var bw = (r * 9) / 10;
        var x0 = mCx - bw / 2;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(x0 + 6, cy - 2, bw - 12, 4);
        dc.fillRoundedRectangle(x0 + 4, cy - 9, 5, 18, 2);
        dc.fillRoundedRectangle(x0 + bw - 9, cy - 9, 5, 18, 2);
        dc.fillRoundedRectangle(x0, cy - 6, 4, 12, 2);
        dc.fillRoundedRectangle(x0 + bw - 4, cy - 6, 4, 12, 2);

        var label = Ui.fitText(dc, WatchUi.loadResource(Rez.Strings.Training) as String, innerWidth(18), [Graphics.FONT_XTINY]);
        dc.drawText(mCx, mCy + 18, Graphics.FONT_XTINY, label[1] as String,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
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

    // Kreis antippen: kcal/Schritte/Protein → Ziel einblenden, Wasser → Wasser-Seite,
    // Mitte → Training. Daneben nichts (versehentliche Tipps öffnen kein Menü).
    function onTap(event as WatchUi.ClickEvent) as Boolean {
        if (Ui.isLogoTap(event)) {
            return true;
        }
        if (!mView.isPaired()) {
            mView.refresh();
            return true;
        }
        var xy = event.getCoordinates();
        var hit = mView.hitAt(xy[0], xy[1]);
        if (hit == 3) {
            openWater();
        } else if (hit == 4) {
            openTraining();
        } else if (hit >= 0) {
            var kinds = [MetricView.KCAL, MetricView.STEPS, MetricView.PROTEIN];
            WatchUi.pushView(new MetricView(kinds[hit] as MetricView.Kind), new MetricDelegate(), WatchUi.SLIDE_LEFT);
        }
        return true;
    }

    function openWater() as Void {
        var view = new WaterView();
        WatchUi.pushView(view, new WaterDelegate(view), WatchUi.SLIDE_LEFT);
    }

    function openTraining() as Void {
        WatchUi.pushView(new PlansLoadingView(), new LogoDelegate(), WatchUi.SLIDE_LEFT);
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
