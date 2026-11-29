import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Dunkles Menü im AvoraSport-Design. Menu2 ist auf der Venu 2 immer weiß
// (Menü-Themes werden dort ignoriert) — deshalb selbst gezeichnet.
// Funktioniert mit Menu2InputDelegate wie ein normales Menu2.
class DarkMenu extends WatchUi.CustomMenu {

    var mHeading as String;

    function initialize(title as String) {
        CustomMenu.initialize(110, Graphics.COLOR_BLACK, {
            :focusItemHeight => 130,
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

        if (focused) {
            // Abgerundeter Rahmen in der Akzentfarbe
            dc.setColor(0x1E1E1E, Graphics.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(w / 8, 6, (w * 3) / 4, h - 12, 18);
            dc.setPenWidth(2);
            dc.setColor(mAccent, Graphics.COLOR_TRANSPARENT);
            dc.drawRoundedRectangle(w / 8, 6, (w * 3) / 4, h - 12, 18);
            dc.setPenWidth(1);
        }

        var cy = h / 2;
        if (mSubText != null) {
            cy = h / 2 - 14;
        }
        dc.setColor(focused ? Graphics.COLOR_WHITE : 0xAAAAAA, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, cy, focused ? Graphics.FONT_MEDIUM : Graphics.FONT_SMALL, mText,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        if (mSubText != null) {
            dc.setColor(focused ? mAccent : 0x666666, Graphics.COLOR_TRANSPARENT);
            dc.drawText(w / 2, cy + 30, Graphics.FONT_XTINY, mSubText as String,
                Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        }
    }
}
