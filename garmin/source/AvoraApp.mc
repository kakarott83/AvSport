import Toybox.Application;
import Toybox.Background;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// Einstieg: Widget (MainView), Glance (AvoraGlanceView) und Hintergrund-Dienst,
// der die Tageswerte alle 15 Minuten über watch-api aktualisiert.
(:background)
class AvoraApp extends Application.AppBase {

    function initialize() {
        AppBase.initialize();
    }

    function onStart(state as Dictionary?) as Void {
        if (Background has :registerForTemporalEvent) {
            Background.registerForTemporalEvent(new Time.Duration(15 * 60));
        }
    }

    // App wird beendet (z. B. Zurück auf dem Startbildschirm): laufendes Training sichern.
    function onStop(state as Dictionary?) as Void {
        finishWorkoutRecording(true);
    }

    function getInitialView() as [WatchUi.Views] or [WatchUi.Views, WatchUi.InputDelegates] {
        seedDemo(); // nur im Simulator-Build (demo.jungle), sonst leer
        var view = new HomeView();
        return [view, new HomeDelegate(view)];
    }

    (:glance)
    function getGlanceView() as [WatchUi.GlanceView] or [WatchUi.GlanceView, WatchUi.GlanceViewDelegate] or Null {
        return [new AvoraGlanceView()];
    }

    function getServiceDelegate() as [System.ServiceDelegate] {
        return [new BgService()];
    }

    // Ergebnis des Hintergrund-Dienstes (Background.exit) — nur hier darf gespeichert werden.
    function onBackgroundData(data as Application.PersistableType) as Void {
        if (data instanceof Dictionary) {
            if (data["unpaired"] == true) {
                Store.reset();
            } else {
                Store.saveSummary(data);
            }
            WatchUi.requestUpdate();
        }
    }
}

function getApp() as AvoraApp {
    return Application.getApp() as AvoraApp;
}
