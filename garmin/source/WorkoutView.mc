import Toybox.Activity;
import Toybox.ActivityRecording;
import Toybox.Attention;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Sensor;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Training direkt auf der Uhr — gleicher Ablauf wie app/(app)/active-workout.tsx:
//  - Standard: Sätze je Übung, danach Pause (rest der Übung), dann nächster Satz/Übung
//  - Zirkel: je Runde ein Satz pro Übung, Pause zwischen Übungen bzw. Runden
//  - Zeit-Übungen (duration > 0): Tippen startet den Countdown, am Ende automatisch erledigt
// Jeder Satz wird über watch-api in exercise_logs gespeichert (inkl. kcal-Schätzung).
//
// Das Training läuft als Aktivitäts-Aufzeichnung (ActivityRecording, Krafttraining):
// So bleibt die App aktiv, wenn das Display ausgeht, Puls/kcal landen zusätzlich in
// Garmin Connect, und jeder Satz ist eine Runde. Beim Beenden wird gespeichert, ohne
// einen einzigen erledigten Satz verworfen.

// Laufende Aufzeichnung — auch für AvoraApp.onStop(), falls die App beendet wird.
// (:background), weil AvoraApp auch im Hintergrund-Dienst geladen wird und onStop
// dort ebenfalls aufgerufen wird (dann ist keine Aufzeichnung aktiv).
(:background)
var gWorkoutSession as ActivityRecording.Session? = null;

// Aufzeichnung beenden: speichern, wenn mindestens ein Satz erledigt ist, sonst verwerfen.
(:background)
function finishWorkoutRecording(save as Boolean) as Void {
    var session = gWorkoutSession;
    gWorkoutSession = null;
    if (session == null) {
        return;
    }
    try {
        if (session.isRecording()) {
            session.stop();
        }
        if (save) {
            session.save();
        } else {
            session.discard();
        }
    } catch (e) {
        System.println("Aufzeichnung beenden fehlgeschlagen: " + e.getErrorMessage());
    }
}

class WorkoutView extends WatchUi.View {

    enum Phase { LOADING, READY, TIMED, REST, DONE, ERROR }

    var mPlanId as String;
    var mDayId as String?;

    var mPhase as Phase = LOADING;
    var mTitle as String = "";
    var mCircuit as Boolean = false;
    var mRounds as Number = 1;
    var mRestEx as Number = 15;
    var mRestRound as Number = 60;
    var mExercises as Array = [];

    var mIdx as Number = 0;          // aktuelle Übung
    var mSet as Number = 1;          // Satz der Übung (Standard)
    var mRound as Number = 1;        // Runde (Zirkel)
    var mPhaseEnd as Number = 0;     // System.getTimer() bei Pausen-/Countdown-Ende
    var mPhaseTotal as Number = 0;   // Länge der laufenden Pause/des Countdowns (s)
    var mStart as Number = 0;        // Trainingsbeginn (System.getTimer())
    var mLastLog as Number = 0;      // letzter gespeicherter Satz (für kcal-Abschnitt)
    var mKcal as Number = 0;
    var mPending as Array = [];      // Sätze, die noch nicht gespeichert werden konnten
    var mSaving as Boolean = false;
    var mError as String? = null;

    var mTimer as Timer.Timer? = null;

    function initialize(planId as String, dayId as String?) {
        View.initialize();
        mPlanId = planId;
        mDayId = dayId;
    }

    function onShow() as Void {
        if (mPhase == LOADING && mExercises.size() == 0) {
            var body = { "action" => "plan", "planId" => mPlanId };
            if (mDayId != null) {
                body.put("dayId", mDayId);
            }
            if (isDemo()) {
                onPlan(200, demoPlan());
            } else {
                Api.post(body, method(:onPlan));
            }
        }
        if (Sensor has :setEnabledSensors) {
            Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);
        }
        if (mTimer == null) {
            mTimer = new Timer.Timer();
            (mTimer as Timer.Timer).start(method(:onTick), 1000, true);
        }
    }

    function onHide() as Void {
        if (mTimer != null) {
            (mTimer as Timer.Timer).stop();
            mTimer = null;
        }
    }

    function onPlan(responseCode as Number, data as Dictionary or String or Null) as Void {
        if (responseCode != 200 || !(data instanceof Dictionary) || !(data["exercises"] instanceof Array)
                || (data["exercises"] as Array).size() == 0) {
            mPhase = ERROR;
            mError = WatchUi.loadResource(Rez.Strings.NoConnection) as String;
            WatchUi.requestUpdate();
            return;
        }
        mTitle = data["title"] as String;
        mCircuit = data["circuit"] == true;
        mRounds = mCircuit ? Store.toNumber(data["rounds"]) : 1;
        mRestEx = Store.toNumber(data["restEx"]);
        mRestRound = Store.toNumber(data["restRound"]);
        mExercises = data["exercises"] as Array;
        mStart = System.getTimer();
        mLastLog = mStart;
        mPhase = READY;
        startRecording();
        WatchUi.requestUpdate();
    }

    function startRecording() as Void {
        if (gWorkoutSession != null || !(Toybox has :ActivityRecording)) {
            return;
        }
        try {
            var name = mTitle.length() > 15 ? mTitle.substring(0, 15) : mTitle;
            var session = ActivityRecording.createSession({
                :name => name.length() > 0 ? name : "AvoraSport",
                :sport => Activity.SPORT_TRAINING,
                :subSport => Activity.SUB_SPORT_STRENGTH_TRAINING
            });
            session.start();
            gWorkoutSession = session;
        } catch (e) {
            // Ohne Aufzeichnung läuft das Training trotzdem (z. B. im Simulator)
            System.println("Aufzeichnung nicht möglich: " + e.getErrorMessage());
        }
    }

    // Mindestens ein Satz erledigt? (Dann wird die Aufzeichnung gespeichert.)
    function hasProgress() as Boolean {
        return mLastLog > mStart;
    }

    // Display kurz einschalten, damit Pausenende/Countdown sichtbar ist.
    function wakeDisplay() as Void {
        if (Attention has :backlight) {
            try {
                Attention.backlight(true);
            } catch (e) {
                // AMOLED-Schutz: zu häufiges Einschalten wird abgelehnt — unkritisch
            }
        }
    }

    // ── Ablauf ─────────────────────────────────────────────────────────────────

    function current() as Dictionary {
        return mExercises[mIdx] as Dictionary;
    }

    // Tippen / START
    function onAction() as Void {
        if (mPhase == READY) {
            var duration = Store.toNumber(current()["duration"]);
            if (duration > 0) {
                startPhase(TIMED, duration);
            } else {
                completeSet();
            }
        } else if (mPhase == TIMED) {
            completeSet();               // Zeit-Übung vorzeitig beenden
        } else if (mPhase == REST) {
            mPhase = READY;              // Pause überspringen
        } else if (mPhase == DONE || mPhase == ERROR) {
            WatchUi.popView(WatchUi.SLIDE_RIGHT);
            return;
        }
        WatchUi.requestUpdate();
    }

    function startPhase(phase as Phase, seconds as Number) as Void {
        mPhase = phase;
        mPhaseTotal = seconds;
        mPhaseEnd = System.getTimer() + seconds * 1000;
    }

    function completeSet() as Void {
        var ex = current();
        var now = System.getTimer();
        var duration = Store.toNumber(ex["duration"]);
        logSet({
            "action" => "log_set",
            "exercise" => ex["name"],
            "reps" => duration > 0 ? null : ex["reps"],
            "weightKg" => Store.toNumber(ex["weight"]) > 0 ? ex["weight"] : null,
            "durationSec" => duration > 0 ? duration : null,
            "totalSec" => (now - mStart) / 1000,
            "segmentSec" => (now - mLastLog) / 1000,
            "circuit" => mCircuit
        });
        mLastLog = now;
        Ui.vibrate(120);
        if (gWorkoutSession != null) {
            try {
                (gWorkoutSession as ActivityRecording.Session).addLap(); // jeder Satz = eine Runde in Garmin Connect
            } catch (e) {
            }
        }

        var count = mExercises.size();
        if (mCircuit) {
            if (mIdx + 1 < count) {
                mIdx += 1;
                restOrReady(mRestEx);
            } else if (mRound < mRounds) {
                mRound += 1;
                mIdx = 0;
                restOrReady(mRestRound);
            } else {
                finish();
            }
        } else {
            var sets = Store.toNumber(ex["sets"]);
            var rest = Store.toNumber(ex["rest"]);
            if (mSet < sets) {
                mSet += 1;
                restOrReady(rest);
            } else if (mIdx + 1 < count) {
                mIdx += 1;
                mSet = 1;
                restOrReady(rest);
            } else {
                finish();
            }
        }
    }

    function finish() as Void {
        mPhase = DONE;
        finishWorkoutRecording(true);
    }

    function restOrReady(seconds as Number) as Void {
        if (seconds > 0) {
            startPhase(REST, seconds);
        } else {
            mPhase = READY;
        }
    }

    // Sekundentakt: Pausen-/Countdown-Ende, Anzeige aktualisieren
    function onTick() as Void {
        if ((mPhase == REST || mPhase == TIMED) && System.getTimer() >= mPhaseEnd) {
            Ui.vibrate(400);
            wakeDisplay();
            if (mPhase == TIMED) {
                completeSet();
            } else {
                mPhase = READY;
            }
        }
        WatchUi.requestUpdate();
    }

    // ── Speichern (mit kleiner Warteschlange bei Verbindungsabbruch) ───────────

    function logSet(body as Dictionary) as Void {
        mPending.add(body);
        flush();
    }

    function flush() as Void {
        if (mSaving || mPending.size() == 0) {
            return;
        }
        if (isDemo()) {
            mPending = [];
            mKcal += 9;
            return;
        }
        mSaving = true;
        Api.post(mPending[0] as Dictionary, method(:onLogged));
    }

    function onLogged(responseCode as Number, data as Dictionary or String or Null) as Void {
        mSaving = false;
        if (responseCode == 200 && data instanceof Dictionary) {
            mKcal += Store.toNumber(data["kcal"]);
            mPending = mPending.slice(1, null);
            flush();
        }
        // Fehler: Eintrag bleibt liegen, nächster Satz versucht es erneut
        WatchUi.requestUpdate();
    }

    // ── Zeichnen ───────────────────────────────────────────────────────────────

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        Ui.drawLogo(dc);

        if (mPhase == LOADING || mPhase == ERROR) {
            var text = mPhase == ERROR ? mError as String : WatchUi.loadResource(Rez.Strings.Loading) as String;
            Ui.drawWrapped(dc, cx, h / 2 - 20, (w * 70) / 100, text, Graphics.FONT_SMALL);
            return;
        }
        if (mPhase == DONE) {
            drawDone(dc, w, h);
            return;
        }
        if (mPhase == REST) {
            drawRest(dc, w, h);
            return;
        }

        var ex = current();
        // Kopf: „Übung 2/6“ bzw. „Runde 1/3 · Übung 2/6“
        var head = (WatchUi.loadResource(Rez.Strings.Exercise) as String) + " " + (mIdx + 1).format("%d") + "/"
            + mExercises.size().format("%d");
        if (mCircuit) {
            head = (WatchUi.loadResource(Rez.Strings.Round) as String) + " " + mRound.format("%d") + "/"
                + mRounds.format("%d") + "  ·  " + head;
        }
        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 17) / 100, Graphics.FONT_XTINY, head, Graphics.TEXT_JUSTIFY_CENTER);

        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        var y = Ui.drawWrapped(dc, cx, (h * 25) / 100, (w * 78) / 100, ex["name"] as String, Graphics.FONT_SMALL);

        if (!mCircuit) {
            dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, y + 4, Graphics.FONT_XTINY,
                (WatchUi.loadResource(Rez.Strings.Set) as String) + " " + mSet.format("%d") + " "
                    + (WatchUi.loadResource(Rez.Strings.Of) as String) + " " + Store.toNumber(ex["sets"]).format("%d"),
                Graphics.TEXT_JUSTIFY_CENTER);
        }

        // Ziel: Wdh. × Gewicht bzw. Zeit (läuft während TIMED herunter)
        var duration = Store.toNumber(ex["duration"]);
        var target;
        if (duration > 0) {
            var left = mPhase == TIMED ? (mPhaseEnd - System.getTimer() + 999) / 1000 : duration;
            target = Ui.formatSeconds(left);
        } else {
            var weight = ex["weight"];
            var reps = Store.toNumber(ex["reps"]);
            target = reps.format("%d") + " " + (WatchUi.loadResource(Rez.Strings.Reps) as String);
            if (Store.toNumber(weight) > 0) {
                target = reps.format("%d") + " × " + formatKg(weight) + " kg";
            }
        }
        dc.setColor(mPhase == TIMED ? Rings.COLOR_STEPS : 0x00E5FF, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 56) / 100, Graphics.FONT_LARGE, target, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);

        // Aktion
        var hint = duration > 0
            ? (mPhase == TIMED ? WatchUi.loadResource(Rez.Strings.TapToFinish) : WatchUi.loadResource(Rez.Strings.TapToStart))
            : WatchUi.loadResource(Rez.Strings.TapSetDone);
        dc.setColor(0x4CAF50, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 68) / 100, Graphics.FONT_XTINY, hint as String, Graphics.TEXT_JUSTIFY_CENTER);

        drawFooter(dc, w, h);
    }

    function drawRest(dc as Graphics.Dc, w as Number, h as Number) as Void {
        var cx = w / 2;
        var cy = (h * 53) / 100;
        var left = (mPhaseEnd - System.getTimer() + 999) / 1000;
        var total = mPhaseTotal > 0 ? mPhaseTotal : 1;
        Rings.draw(dc, cx, cy, (w * 36) / 100, w / 20, left.toFloat() / total, Rings.COLOR_STEPS, Rings.TRACK_STEPS);

        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy - (h * 17) / 100, Graphics.FONT_XTINY, WatchUi.loadResource(Rez.Strings.Rest) as String,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(Rings.COLOR_STEPS, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy - (h * 3) / 100, Graphics.FONT_NUMBER_MEDIUM, Ui.formatSeconds(left),
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);

        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        Ui.drawWrapped(dc, cx, cy + (h * 10) / 100, (w * 66) / 100,
            (WatchUi.loadResource(Rez.Strings.UpNext) as String) + " " + (current()["name"] as String), Graphics.FONT_XTINY);
        dc.setColor(Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 89) / 100, Graphics.FONT_XTINY, WatchUi.loadResource(Rez.Strings.TapToSkip) as String,
            Graphics.TEXT_JUSTIFY_CENTER);
    }

    function drawDone(dc as Graphics.Dc, w as Number, h as Number) as Void {
        var cx = w / 2;
        dc.setColor(0x4CAF50, Graphics.COLOR_TRANSPARENT);
        Ui.drawWrapped(dc, cx, (h * 30) / 100, (w * 75) / 100, WatchUi.loadResource(Rez.Strings.WorkoutDone) as String,
            Graphics.FONT_MEDIUM);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, (h * 55) / 100, Graphics.FONT_SMALL,
            Ui.formatSeconds((mLastLog - mStart) / 1000) + "  ·  " + mKcal.format("%d") + " kcal", Graphics.TEXT_JUSTIFY_CENTER);
        if (mPending.size() > 0) {
            dc.setColor(0xFF9100, Graphics.COLOR_TRANSPARENT);
            dc.drawText(cx, (h * 68) / 100, Graphics.FONT_XTINY, WatchUi.loadResource(Rez.Strings.NotSaved) as String,
                Graphics.TEXT_JUSTIFY_CENTER);
            flush();
        }
    }

    // Unten: Puls + Trainingszeit
    function drawFooter(dc as Graphics.Dc, w as Number, h as Number) as Void {
        var hr = null;
        var info = Sensor.getInfo();
        if (info has :heartRate && info.heartRate != null) {
            hr = info.heartRate;
        }
        var text = Ui.formatSeconds((System.getTimer() - mStart) / 1000);
        if (hr != null) {
            text = "♥ " + (hr as Number).format("%d") + "   " + text;
        }
        dc.setColor(hr != null ? Rings.COLOR_PROTEIN : Rings.MUTED, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, (h * 80) / 100, Graphics.FONT_XTINY, text, Graphics.TEXT_JUSTIFY_CENTER);
    }

    function formatKg(value) as String {
        var n = value instanceof Number ? value.toFloat() : value as Float;
        return n == n.toNumber() ? n.toNumber().format("%d") : Store.decimal(n);
    }

    function isActive() as Boolean {
        return mPhase == READY || mPhase == TIMED || mPhase == REST;
    }
}

class WorkoutDelegate extends PageDelegate {

    var mView as WorkoutView;

    function initialize(view as WorkoutView) {
        PageDelegate.initialize();
        mView = view;
    }

    function onAction() as Boolean {
        mView.onAction();
        return true;
    }

    // Logo / Zurück während des Trainings → nachfragen
    function goHome() as Boolean {
        if (!mView.isActive()) {
            return PageDelegate.goHome();
        }
        WatchUi.pushView(
            new WatchUi.Confirmation(WatchUi.loadResource(Rez.Strings.EndWorkout) as String),
            new EndWorkoutDelegate(mView),
            WatchUi.SLIDE_UP
        );
        return true;
    }
}

class EndWorkoutDelegate extends WatchUi.ConfirmationDelegate {

    var mView as WorkoutView;

    function initialize(view as WorkoutView) {
        ConfirmationDelegate.initialize();
        mView = view;
    }

    function onResponse(response as WatchUi.Confirm) as Boolean {
        if (response == WatchUi.CONFIRM_YES) {
            finishWorkoutRecording(mView.hasProgress());
            // Confirmation schließt sich selbst; danach das Training verlassen
            WatchUi.popView(WatchUi.SLIDE_RIGHT);
        }
        return true;
    }
}
