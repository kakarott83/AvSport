import Toybox.Communications;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Timer;
import Toybox.WatchUi;

// Vollansicht: Kopplungscode bzw. Ringe für kcal und Wasser.
class MainView extends WatchUi.View {

    const COLOR_KCAL = 0x00E5FF;
    const COLOR_WATER = 0x29B6F6;
    const COLOR_TRACK = 0x2A2A2A;

    var mStatus as String? = null;      // Fehler- oder Hinweistext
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

    function isPaired() as Boolean {
        return Store.token() != null && Store.code() == null && Store.summary() != null;
    }

    // ── Netzwerk ───────────────────────────────────────────────────────────────

    function refresh() as Void {
        if (mBusy) {
            return;
        }
        if (Store.token() == null) {
            startPairing();
        } else {
            request({ "action" => "summary" }, method(:onSummary));
        }
    }

    function addWater(ml as Number) as Void {
        request({ "action" => "water_add", "ml" => ml }, method(:onSummary));
    }

    function startPairing() as Void {
        mBusy = true;
        mStatus = WatchUi.loadResource(Rez.Strings.Connecting) as String;
        WatchUi.requestUpdate();
        Communications.makeWebRequest(
            Store.API_URL,
            { "action" => "pair_start", "deviceName" => WatchUi.loadResource(Rez.Strings.DeviceName) as String },
            {
                :method => Communications.HTTP_REQUEST_METHOD_POST,
                :headers => { "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onPairStart)
        );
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

    function request(body as Dictionary, callback as Method) as Void {
        var token = Store.token();
        if (token == null) {
            return;
        }
        body.put("tzOffsetMin", Store.tzOffsetMin());
        mBusy = true;
        Communications.makeWebRequest(
            Store.API_URL,
            body,
            {
                :method => Communications.HTTP_REQUEST_METHOD_POST,
                :headers => {
                    "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON,
                    "X-Watch-Token" => token
                },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            callback
        );
    }

    function onSummary(responseCode as Number, data as Dictionary or String or Null) as Void {
        mBusy = false;
        if (responseCode == 401) {
            // In der App entkoppelt oder Code abgelaufen → neu koppeln
            stopPolling();
            Store.reset();
            startPairing();
            return;
        }
        if (responseCode == 200 && data instanceof Dictionary) {
            if (data["paired"] == true) {
                stopPolling();
                Store.saveSummary(data);
                mStatus = null;
            } else {
                // Noch nicht in der App eingegeben — weiter warten
                startPolling();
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
            (mPollTimer as Timer.Timer).start(method(:onPollTimer), 5000, true);
        }
    }

    function stopPolling() as Void {
        if (mPollTimer != null) {
            (mPollTimer as Timer.Timer).stop();
            mPollTimer = null;
        }
    }

    function onPollTimer() as Void {
        refresh();
    }

    // ── Zeichnen ───────────────────────────────────────────────────────────────

    function onUpdate(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var w = dc.getWidth();
        var h = dc.getHeight();
        var code = Store.code();

        if (code != null) {
            drawPairing(dc, w, h, code);
        } else if (Store.summary() != null) {
            drawSummary(dc, w, h, Store.summary() as Dictionary);
        }

        if (mStatus != null) {
            dc.setColor(0xFF9100, Graphics.COLOR_TRANSPARENT);
            dc.drawText(w / 2, (h * 82) / 100, Graphics.FONT_XTINY, mStatus as String, Graphics.TEXT_JUSTIFY_CENTER);
        }
    }

    function drawPairing(dc as Graphics.Dc, w as Number, h as Number, code as String) as Void {
        dc.setColor(0x8A8A8A, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, (h * 22) / 100, Graphics.FONT_SMALL, WatchUi.loadResource(Rez.Strings.PairTitle) as String,
            Graphics.TEXT_JUSTIFY_CENTER);
        // Textschrift statt FONT_NUMBER_*: Zahlen-Schriften enthalten nur Ziffern,
        // die Buchstaben des Codes würden fehlen. Lücke in der Mitte: „K7M 4QX“.
        var shown = code.length() == 6 ? code.substring(0, 3) + " " + code.substring(3, 6) : code;
        dc.setColor(COLOR_KCAL, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, h / 2, Graphics.FONT_LARGE, shown, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        drawWrapped(dc, w / 2, (h * 64) / 100, (w * 70) / 100, WatchUi.loadResource(Rez.Strings.PairHint) as String);
    }

    function drawSummary(dc as Graphics.Dc, w as Number, h as Number, s as Dictionary) as Void {
        var today = Store.isToday(s);
        var kcal = today ? Store.toNumber(s["kcalEaten"]) : 0;
        var kcalGoal = Store.toNumber(s["kcalGoal"]);
        var water = today ? Store.toNumber(s["waterMl"]) : 0;
        var waterGoal = Store.toNumber(s["waterGoalMl"]);
        var of = WatchUi.loadResource(Rez.Strings.Of) as String;

        dc.setColor(0x8A8A8A, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, (h * 12) / 100, Graphics.FONT_XTINY, WatchUi.loadResource(Rez.Strings.Today) as String,
            Graphics.TEXT_JUSTIFY_CENTER);

        var r = w / 6;
        var cy = (h * 45) / 100;
        drawRing(dc, (w * 30) / 100, cy, r, ratio(kcal, kcalGoal), COLOR_KCAL, kcal.format("%d"),
            kcalGoal > 0 ? of + " " + kcalGoal.format("%d") : "kcal");
        drawRing(dc, (w * 70) / 100, cy, r, ratio(water, waterGoal), COLOR_WATER, Store.liters(water) + " l",
            waterGoal > 0 ? of + " " + Store.liters(waterGoal) + " l" : WatchUi.loadResource(Rez.Strings.Water) as String);

        if (mStatus == null) {
            dc.setColor(0x8A8A8A, Graphics.COLOR_TRANSPARENT);
            dc.drawText(w / 2, (h * 74) / 100, Graphics.FONT_XTINY, WatchUi.loadResource(Rez.Strings.TapToAdd) as String,
                Graphics.TEXT_JUSTIFY_CENTER);
        }
    }

    function drawRing(dc as Graphics.Dc, cx as Number, cy as Number, r as Number, progress as Float,
            color as Number, value as String, label as String) as Void {
        dc.setPenWidth(6);
        dc.setColor(COLOR_TRACK, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(cx, cy, r);
        if (progress > 0.0) {
            dc.setColor(color, Graphics.COLOR_TRANSPARENT);
            var sweep = (progress * 360).toNumber();
            if (sweep >= 360) {
                dc.drawCircle(cx, cy, r);
            } else if (sweep > 0) {
                dc.drawArc(cx, cy, r, Graphics.ARC_CLOCKWISE, 90, 90 - sweep);
            }
        }
        dc.setPenWidth(1);
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy - 8, Graphics.FONT_SMALL, value, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(0x8A8A8A, Graphics.COLOR_TRANSPARENT);
        dc.drawText(cx, cy + 16, Graphics.FONT_XTINY, label, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    function ratio(value as Number, goal as Number) as Float {
        if (goal <= 0) {
            return 0.0;
        }
        var r = value.toFloat() / goal;
        return r > 1.0 ? 1.0 : r;
    }

    // Einfacher Wortumbruch für den Hinweistext unter dem Code.
    function drawWrapped(dc as Graphics.Dc, cx as Number, y as Number, maxWidth as Number, text as String) as Void {
        var font = Graphics.FONT_XTINY;
        var lineHeight = dc.getFontHeight(font);
        var line = "";
        var rest = text;
        while (rest.length() > 0) {
            var space = rest.find(" ");
            var word = space == null ? rest : rest.substring(0, space);
            rest = space == null ? "" : rest.substring(space + 1, rest.length());
            var candidate = line.length() == 0 ? word : line + " " + word;
            if (dc.getTextWidthInPixels(candidate, font) > maxWidth && line.length() > 0) {
                dc.drawText(cx, y, font, line, Graphics.TEXT_JUSTIFY_CENTER);
                y += lineHeight;
                line = word;
            } else {
                line = candidate;
            }
        }
        if (line.length() > 0) {
            dc.drawText(cx, y, font, line, Graphics.TEXT_JUSTIFY_CENTER);
        }
    }
}
