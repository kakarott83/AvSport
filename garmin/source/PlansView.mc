import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Trainingspläne laden → Liste → (Tag wählen) → Plan laden → Training starten.
class PlansLoadingView extends WatchUi.View {

    var mText as String;
    var mStarted as Boolean = false;

    function initialize() {
        View.initialize();
        mText = WatchUi.loadResource(Rez.Strings.Loading) as String;
    }

    function onShow() as Void {
        if (!mStarted) {
            mStarted = true;
            if (isDemo()) {
                onPlans(200, { "plans" => demoPlans() });
            } else {
                Api.post({ "action" => "plans" }, method(:onPlans));
            }
        }
    }

    function onPlans(responseCode as Number, data as Dictionary or String or Null) as Void {
        if (responseCode != 200 || !(data instanceof Dictionary) || !(data["plans"] instanceof Array)) {
            showError(WatchUi.loadResource(Rez.Strings.NoConnection) as String);
            return;
        }
        var plans = data["plans"] as Array;
        if (plans.size() == 0) {
            showError(WatchUi.loadResource(Rez.Strings.NoPlans) as String);
            return;
        }
        var menu = new DarkMenu(WatchUi.loadResource(Rez.Strings.Training) as String);
        for (var i = 0; i < plans.size(); i++) {
            var p = plans[i] as Dictionary;
            var days = p["days"] as Array;
            var sub = days.size() > 1
                ? days.size().format("%d") + " " + (WatchUi.loadResource(Rez.Strings.Days) as String)
                : (p["circuit"] == true ? WatchUi.loadResource(Rez.Strings.Circuit) as String : null);
            menu.addItem(new DarkMenuItem(i, p["title"] as String, sub, 0x00E5FF));
        }
        WatchUi.switchToView(menu, new PlansMenuDelegate(plans), WatchUi.SLIDE_LEFT);
    }

    function showError(text as String) as Void {
        mText = text;
        WatchUi.requestUpdate();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        Ui.drawLogo(dc);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        Ui.drawWrapped(dc, dc.getWidth() / 2, dc.getHeight() / 2 - 20, (dc.getWidth() * 70) / 100, mText,
            Graphics.FONT_SMALL);
    }
}

class PlansMenuDelegate extends WatchUi.Menu2InputDelegate {

    var mPlans as Array;

    function initialize(plans as Array) {
        Menu2InputDelegate.initialize();
        mPlans = plans;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        var plan = mPlans[item.getId() as Number] as Dictionary;
        var days = plan["days"] as Array;
        if (days.size() > 1) {
            var menu = new DarkMenu(plan["title"] as String);
            for (var i = 0; i < days.size(); i++) {
                var d = days[i] as Dictionary;
                var label = d["label"] as String;
                menu.addItem(new DarkMenuItem(d["id"] as String, label.length() > 0 ? label : (i + 1).format("%d"), null, 0x00E5FF));
            }
            WatchUi.switchToView(menu, new DayMenuDelegate(plan["id"] as String), WatchUi.SLIDE_LEFT);
        } else {
            startPlan(plan["id"] as String, null);
        }
    }
}

class DayMenuDelegate extends WatchUi.Menu2InputDelegate {

    var mPlanId as String;

    function initialize(planId as String) {
        Menu2InputDelegate.initialize();
        mPlanId = planId;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        startPlan(mPlanId, item.getId() as String);
    }
}

// Plan laden und Trainings-Ansicht öffnen (ersetzt das Menü → Logo/Zurück führt zur Startseite).
function startPlan(planId as String, dayId as String?) as Void {
    var view = new WorkoutView(planId, dayId);
    WatchUi.switchToView(view, new WorkoutDelegate(view), WatchUi.SLIDE_LEFT);
}

// Lade-/Fehlerseite: Logo tippen → Startseite
class LogoDelegate extends PageDelegate {
    function initialize() {
        PageDelegate.initialize();
    }
}
