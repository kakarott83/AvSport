import Toybox.Graphics;
import Toybox.Lang;

// Ringe wie im App-Dashboard (app/(app)/(tabs)/index.tsx → GoalRings):
// außen kcal (grün), dann Schritte (orange), Protein (rot), innen Wasser (blau).
module Rings {
    const COLOR_KCAL = 0x22C55E;
    const COLOR_STEPS = 0xFF9100;
    const COLOR_PROTEIN = 0xFF5252;
    const COLOR_WATER = 0x29B6F6;

    const TRACK_KCAL = 0x1A2A2A;
    const TRACK_STEPS = 0x2A1A08;
    const TRACK_PROTEIN = 0x2A0D0D;
    const TRACK_WATER = 0x0A1F28;

    const MUTED = 0x8A8A8A;

    // Ein Fortschrittsring, Start oben, im Uhrzeigersinn.
    function draw(dc as Graphics.Dc, cx as Number, cy as Number, r as Number, width as Number,
            progress as Float, color as Number, track as Number) as Void {
        dc.setPenWidth(width);
        dc.setColor(track, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(cx, cy, r);
        if (progress > 0.0) {
            dc.setColor(color, Graphics.COLOR_TRANSPARENT);
            var sweep = (progress >= 1.0 ? 360 : (progress * 360).toNumber());
            if (sweep >= 360) {
                dc.drawCircle(cx, cy, r);
            } else if (sweep > 0) {
                dc.drawArc(cx, cy, r, Graphics.ARC_CLOCKWISE, 90, 90 - sweep);
            }
        }
        dc.setPenWidth(1);
    }

    function ratio(value as Number, goal as Number) as Float {
        if (goal <= 0) {
            return 0.0;
        }
        var r = value.toFloat() / goal;
        return r > 1.0 ? 1.0 : (r < 0.0 ? 0.0 : r);
    }
}
