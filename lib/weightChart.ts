/**
 * lib/weightChart.ts — Achsen und Abstände für das Gewichtsdiagramm auf dem
 * Dashboard (react-native-gifted-charts LineChart).
 *
 * Ohne diese Werte rechnet gifted-charts mit 50 px pro Punkt (das Diagramm
 * wird breiter als die Karte und scrollt, der neueste Wert liegt außerhalb)
 * und mit einer y-Achse ab 0 kg, auf der Schwankungen kaum sichtbar sind.
 */

export interface WeightChartScale {
  /** Untergrenze der y-Achse (ganze kg), an gifted-charts als `yAxisOffset`. */
  yAxisOffset: number;
  /** Höhe eines Abschnitts in kg. */
  stepValue: number;
  /** Achsenspanne oberhalb von `yAxisOffset` (gifted-charts rechnet relativ). */
  maxValue: number;
}

/** y-Achse knapp um die Messwerte, mit 1 kg Luft nach oben und unten. */
export function weightChartScale(values: number[], sections = 3): WeightChartScale {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) return { yAxisOffset: 0, stepValue: 1, maxValue: sections };
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const yAxisOffset = Math.max(0, Math.floor(min) - 1);
  const span = Math.ceil(max) + 1 - yAxisOffset;
  const stepValue = Math.max(1, Math.ceil(span / sections));
  return { yAxisOffset, stepValue, maxValue: stepValue * sections };
}

/** Abstand zwischen zwei Punkten, damit alle Punkte in die Breite passen. */
export function weightChartSpacing(points: number, width: number, pad: number): number {
  if (points < 2) return 0;
  return Math.max(1, (width - 2 * pad) / (points - 1));
}

/** Jede wievielte Beschriftung angezeigt wird (höchstens ~5 Datumsangaben). */
export function weightLabelStep(points: number): number {
  return points > 5 ? Math.ceil(points / 5) : 1;
}
