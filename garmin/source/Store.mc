import Toybox.Application;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;

// Gemeinsamer Zustand für App, Glance und Hintergrund-Dienst.
// Token: geheim, nur hier auf der Uhr (Server kennt nur den Hash).
(:background :glance)
module Store {
    const KEY_TOKEN = "token";
    const KEY_CODE = "code";
    const KEY_SUMMARY = "summary";
    const KEY_UPDATED = "updatedAt";

    const API_URL = "https://assmvtdzjegddyqqaacx.supabase.co/functions/v1/watch-api";

    function token() as String? {
        return Application.Storage.getValue(KEY_TOKEN) as String?;
    }

    function code() as String? {
        return Application.Storage.getValue(KEY_CODE) as String?;
    }

    function setPairing(token as String, code as String) as Void {
        Application.Storage.setValue(KEY_TOKEN, token);
        Application.Storage.setValue(KEY_CODE, code);
    }

    // Entkoppelt (Server meldet 401) → alles verwerfen, neue Kopplung starten.
    function reset() as Void {
        Application.Storage.deleteValue(KEY_TOKEN);
        Application.Storage.deleteValue(KEY_CODE);
        Application.Storage.deleteValue(KEY_SUMMARY);
        Application.Storage.deleteValue(KEY_UPDATED);
    }

    function summary() as Dictionary? {
        return Application.Storage.getValue(KEY_SUMMARY) as Dictionary?;
    }

    function saveSummary(data as Dictionary) as Void {
        Application.Storage.setValue(KEY_SUMMARY, {
            "kcalEaten" => data["kcalEaten"],
            "kcalGoal" => data["kcalGoal"],
            "proteinG" => data["proteinG"],
            "proteinGoalG" => data["proteinGoalG"],
            "waterMl" => data["waterMl"],
            "waterGoalMl" => data["waterGoalMl"],
            "day" => dayKey()
        });
        Application.Storage.setValue(KEY_CODE, null);
        Application.Storage.setValue(KEY_UPDATED, Time.now().value());
    }

    // Werte von gestern zählen heute nicht mehr.
    function isToday(summary as Dictionary) as Boolean {
        return summary["day"] == dayKey();
    }

    function dayKey() as Number {
        var info = Time.Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        return (info.year as Number) * 10000 + (info.month as Number) * 100 + (info.day as Number);
    }

    // Abweichung der Uhrzeit von UTC in Minuten (für den lokalen Tag auf dem Server).
    function tzOffsetMin() as Number {
        return System.getClockTime().timeZoneOffset / 60;
    }

    function toNumber(value) as Number {
        if (value instanceof Number) {
            return value;
        }
        if (value instanceof Float || value instanceof Double || value instanceof Long) {
            return value.toNumber();
        }
        return 0;
    }

    // 1234 ml → "1,2" (deutsch) bzw. "1.2"
    function liters(ml as Number) as String {
        return decimal(ml / 1000.0);
    }

    // Eine Nachkommastelle, auf Deutsch mit Komma
    function decimal(value as Float) as String {
        var text = value.format("%.1f");
        if (System.getDeviceSettings().systemLanguage == System.LANGUAGE_DEU) {
            var idx = text.find(".");
            if (idx != null) {
                text = text.substring(0, idx) + "," + text.substring(idx + 1, text.length());
            }
        }
        return text;
    }
}
