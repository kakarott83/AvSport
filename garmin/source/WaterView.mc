import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Eigener Wasser-Bildschirm: Ring + Menge; Tippen → Menge wählen.
class WaterView extends WatchUi.View {

    var mStatus as String? = null;
    var mBusy as Boolean = false;

    function initialize() {
        View.initialize();
    }

    function add(ml as Number) as Void {
        if (mBusy) {
            return;
        }
        if (isDemo()) {
            mStatus = WatchUi.loadResource(Rez.Strings.WaterAdded) as String;
            WatchUi.requestUpdate();
            return;
        }
        mBusy = true;
        mStatus = WatchUi.loadResource(Rez.Strings.Saving) as String;
        WatchUi.requestUpdate();
        Api.post({ "action" => "water_add", "ml" => ml }, method(:onAdded));
    }

    function onAdded(responseCode as Number, data as Dictionary or String or Null) as Void {
        mBusy = false;
        if (responseCode == 200 && data instanceof Dictionary && data["paired"] == true) {
            Store.saveSummary(data);
            mStatus = WatchUi.loadResource(Rez.Strings.WaterAdded) as String;
            Ui.vibrate(150);
        } else {
            mStatus = WatchUi.loadResource(Rez.Strings.NoConnection) as String;
        }
        WatchUi.requestUpdate();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = (h * 51) / 100;
        Ui.drawLogo(dc);

        var water = 0;
        var goal = 0;
        var s = Store.summary();
        if (s != null) {
            water = Store.isToday(s) ? Store.toNumber(s["waterMl"]) : 0;
            goal = Store.toNumber(s["waterGoalMl"]);
        }

        Rings.draw(dc, cx, cy, (w * 32) / 100, w / 16, Rings.ratio(water, goal), Rings.COLOR_WATER, Rings.TRACK_WATER);

        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy - (h * 14) / 100, Graphics.FONT_XTINY, WatchUi.loadResource(Rez.Strings.Water) as String,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(Rings.COLOR_WATER, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy - (h * 2) / 100, Graphics.FONT_LARGE, Store.liters(water) + " l",
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        if (goal > 0) {
            dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, cy + (h * 10) / 100, Graphics.FONT_XTINY,
                (WatchUi.loadResource(Rez.Strings.Of) as String) + " " + Store.liters(goal) + " l",
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        }

        dc.setColor(mStatus != null ? 0x4CAF50 : Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 88) / 100, Graphics.FONT_XTINY,
            mStatus != null ? mStatus as String : WatchUi.loadResource(Rez.Strings.TapToAdd) as String,
            Graphics.TEXT_JUSTIFY_CENTER);
    }
}

class WaterDelegate extends PageDelegate {

    var mView as WaterView;

    function initialize(view as WaterView) {
        PageDelegate.initialize();
        mView = view;
    }

    function onAction() as Boolean {
        var menu = new DarkMenu(WatchUi.loadResource(Rez.Strings.Water) as String);
        menu.addItem(new DarkMenuItem(250, "+250 ml", null, Rings.COLOR_WATER));
        menu.addItem(new DarkMenuItem(330, "+330 ml", null, Rings.COLOR_WATER));
        menu.addItem(new DarkMenuItem(500, "+500 ml", null, Rings.COLOR_WATER));
        menu.addItem(new DarkMenuItem(750, "+750 ml", null, Rings.COLOR_WATER));
        WatchUi.pushView(menu, new WaterAmountDelegate(mView), WatchUi.SLIDE_UP);
        return true;
    }
}

class WaterAmountDelegate extends WatchUi.Menu2InputDelegate {

    var mView as WaterView;

    function initialize(view as WaterView) {
        Menu2InputDelegate.initialize();
        mView = view;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        mView.add(item.getId() as Number);
    }
}
