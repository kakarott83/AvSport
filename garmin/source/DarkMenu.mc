import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Dunkles Menü im AvoraSport-Design. Menu2 ist auf der Venu 2 immer weiß
// (Menü-Themes werden dort ignoriert) — deshalb selbst gezeichnet.
// Funktioniert mit Menu2InputDelegate wie ein normales Menu2.
class DarkMenu extends WatchUi.CustomMenu {

    var mHeading as String;

    function initialize(title as String) {
        CustomMenu.initialize(140, Graphics.COLOR_BLACK, {
            :focusItemHeight => 160,
            :titleItemHeight => 110
        });
        mHeading = title;
    }

    function drawTitle(dc as Graphics.Dc) as Void {
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        var logo = WatchUi.loadResource(Rez.Drawables.LogoSmall) as Graphics.BitmapType;
        dc.drawBitmap((dc.getWidth() - Ui.LOGO_SIZE) / 2, 14, logo);
        dc.setColor(0x8A8A8A, Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth() / 2, dc.getHeight() - 22, Graphics.FONT_XTINY, mHeading,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }
}

// Menü-Delegate: Tippen auf Logo/Titel → immer zur Startseite.
// depth = wie viele Ansichten über der Startseite liegen (Menü mitgezählt).
class DarkMenuDelegate extends WatchUi.Menu2InputDelegate {

    var mDepth as Number;

    function initialize(depth as Number) {
        Menu2InputDelegate.initialize();
        mDepth = depth;
    }

    function onTitle() as Void {
        for (var i = 0; i < mDepth; i++) {
            WatchUi.popView(WatchUi.SLIDE_RIGHT);
        }
    }
}

class DarkMenuItem extends WatchUi.CustomMenuItem {

    var mText as String;
    var mSubText as String?;
    var mAccent as Number;

    // color: Akzentfarbe (z. B. Wasser-Blau), wird bei Fokus verwendet
    function initialize(id as Object, label as String, sub as String?, color as Number) {
        CustomMenuItem.initialize(id, {});
        mText = label;
        mSubText = sub;
        mAccent = color;
    }

    function draw(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var focused = isFocused();
        // Sichtbare Breite auf dem runden Display (Mitte) — Text bleibt darin
        var boxW = (w * 82) / 100;
        var boxX = (w - boxW) / 2;
        var textW = boxW - 24;

        if (focused) {
            dc.setColor(0x1E1E1E, Graphics.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(boxX, 4, boxW, h - 8, 22);
            dc.setPenWidth(3);
            dc.setColor(mAccent, Graphics.COLOR_TRANSPARENT);
            dc.drawRoundedRectangle(boxX, 4, boxW, h - 8, 22);
            dc.setPenWidth(1);
        }

        var fonts = focused
            ? [Graphics.FONT_MEDIUM, Graphics.FONT_SMALL, Graphics.FONT_TINY]
            : [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY];
        // Passt der Name nicht in eine Zeile der Startschrift → zwei Zeilen statt kürzen
        var font = fonts[0] as Graphics.FontType;
        var lines = [mText];
        if (dc.getTextWidthInPixels(mText, font) > textW) {
            var two = Ui.splitTwoLines(dc, mText, textW, fonts[1] as Graphics.FontType);
            if (two != null) {
                font = fonts[1] as Graphics.FontType;
                lines = two;
            } else {
                var fit = Ui.fitText(dc, mText, textW, fonts);
                font = fit[0] as Graphics.FontType;
                lines = [fit[1]];
            }
        }
        var lineH = dc.getFontHeight(font);
        var labelH = lineH * lines.size();
        var subH = mSubText != null ? dc.getFontHeight(Graphics.FONT_XTINY) : 0;
        var gap = mSubText != null ? 2 : 0;
        // Name + Unterzeile als Block vertikal zentrieren
        var top = (h - labelH - gap - subH) / 2;

        dc.setColor(focused ? Graphics.COLOR_WHITE : 0xAAAAAA, Graphics.COLOR_TRANSPARENT);
        for (var i = 0; i < lines.size(); i++) {
            dc.drawText(w / 2, top + i * lineH, font, lines[i] as String, Graphics.TEXT_JUSTIFY_CENTER);
        }
        if (mSubText != null) {
            var sub = Ui.fitText(dc, mSubText as String, textW, [Graphics.FONT_XTINY]);
            dc.setColor(focused ? mAccent : 0x666666, Graphics.COLOR_TRANSPARENT);
            dc.drawText(w / 2, top + labelH + gap, Graphics.FONT_XTINY, sub[1] as String, Graphics.TEXT_JUSTIFY_CENTER);
        }
    }
}
