import Toybox.Attention;
import Toybox.Graphics;
import Toybox.System;
import Toybox.Lang;
import Toybox.WatchUi;

// Kleine Zeichen-Helfer.
// BehaviorDelegate macht aus jedem Tippen onSelect (ohne Koordinaten) — für das
// Logo brauchen die Unterseiten deshalb einen InputDelegate.
class PageDelegate extends WatchUi.InputDelegate {

    function initialize() {
        InputDelegate.initialize();
    }

    function onTap(event as WatchUi.ClickEvent) as Boolean {
        if (Ui.isLogoTap(event)) {
            return goHome();
        }
        return onAction();
    }

    function onKey(event as WatchUi.KeyEvent) as Boolean {
        var key = event.getKey();
        if (key == WatchUi.KEY_ENTER || key == WatchUi.KEY_START) {
            return onAction();
        }
        if (key == WatchUi.KEY_ESC) {
            return goHome();
        }
        return false;
    }

    function onSwipe(event as WatchUi.SwipeEvent) as Boolean {
        if (event.getDirection() == WatchUi.SWIPE_RIGHT) {
            return goHome();
        }
        return false;
    }

    // Hauptaktion der Seite (Tippen auf die Fläche / START)
    function onAction() as Boolean {
        return false;
    }

    // Zur Startseite: Unterseiten ersetzen sich gegenseitig, darunter liegt immer die Startseite.
    function goHome() as Boolean {
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
        return true;
    }
}

module Ui {

    const LOGO_SIZE = 44;

    // Kleines AvoraSport-Logo oben mittig (auf jeder Seite → zurück zur Startseite).
    function drawLogo(dc as Graphics.Dc) as Void {
        var logo = WatchUi.loadResource(Rez.Drawables.LogoSmall) as Graphics.BitmapType;
        dc.drawBitmap((dc.getWidth() - LOGO_SIZE) / 2, logoTop(dc.getHeight()), logo);
    }

    function logoTop(h as Number) as Number {
        return (h * 4) / 100;
    }

    // Tippen auf das Logo? (etwas großzügiger als das Bild)
    function isLogoTap(event as WatchUi.ClickEvent) as Boolean {
        var xy = event.getCoordinates();
        var w = System.getDeviceSettings().screenWidth;
        var h = System.getDeviceSettings().screenHeight;
        var top = logoTop(h);
        return xy[1] <= top + LOGO_SIZE + 16 && xy[0] >= w / 2 - LOGO_SIZE && xy[0] <= w / 2 + LOGO_SIZE;
    }

    // Text mittig mit Wortumbruch; liefert die y-Position unter dem Text.
    function drawWrapped(dc as Graphics.Dc, cx as Number, y as Number, maxWidth as Number, text as String,
            font as Graphics.FontType) as Number {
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
            y += lineHeight;
        }
        return y;
    }

    // Größte Schrift (ab `fonts[0]`), in die der Text passt; sonst kleinste + „…“.
    // Liefert [font, text].
    function fitText(dc as Graphics.Dc, text as String, maxWidth as Number, fonts as Array) as Array {
        for (var i = 0; i < fonts.size(); i++) {
            if (dc.getTextWidthInPixels(text, fonts[i] as Graphics.FontType) <= maxWidth) {
                return [fonts[i], text];
            }
        }
        var font = fonts[fonts.size() - 1] as Graphics.FontType;
        var cut = text;
        while (cut.length() > 1 && dc.getTextWidthInPixels(cut + "…", font) > maxWidth) {
            cut = cut.substring(0, cut.length() - 1);
        }
        return [font, cut + "…"];
    }

    // Text an einem Leerzeichen (nahe der Mitte) auf zwei Zeilen verteilen, wenn
    // beide Zeilen in `font` passen. Sonst null.
    function splitTwoLines(dc as Graphics.Dc, text as String, maxWidth as Number,
            font as Graphics.FontType) as Array? {
        var best = null;
        var bestDiff = 9999;
        var idx = text.find(" ");
        var offset = 0;
        while (idx != null) {
            var pos = offset + idx;
            var a = text.substring(0, pos);
            var b = text.substring(pos + 1, text.length());
            var wa = dc.getTextWidthInPixels(a, font);
            var wb = dc.getTextWidthInPixels(b, font);
            if (wa <= maxWidth && wb <= maxWidth) {
                var diff = (wa - wb).abs();
                if (diff < bestDiff) {
                    bestDiff = diff;
                    best = [a, b];
                }
            }
            offset = pos + 1;
            var rest = text.substring(offset, text.length());
            idx = rest.find(" ");
        }
        return best;
    }

    function formatSeconds(total as Number) as String {
        if (total < 0) {
            total = 0;
        }
        return (total / 60).format("%d") + ":" + (total % 60).format("%02d");
    }

    function vibrate(ms as Number) as Void {
        if (Attention has :vibrate) {
            Attention.vibrate([new Attention.VibeProfile(100, ms)]);
        }
    }
}
