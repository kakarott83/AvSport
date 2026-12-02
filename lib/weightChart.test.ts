import { weightChartScale, weightChartSpacing, weightLabelStep } from './weightChart';

describe('weightChartScale', () => {
  it('legt die Achse knapp um die Werte und deckt das Maximum ab', () => {
    const s = weightChartScale([82.4, 81.1, 83.9]);
    expect(s.yAxisOffset).toBe(80);
    expect(s.yAxisOffset + s.maxValue).toBeGreaterThanOrEqual(84);
    expect(s.maxValue).toBe(s.stepValue * 3);
  });

  it('kommt mit gleichen Werten und leeren Listen zurecht', () => {
    expect(weightChartScale([70, 70])).toEqual({ yAxisOffset: 69, stepValue: 1, maxValue: 3 });
    expect(weightChartScale([])).toEqual({ yAxisOffset: 0, stepValue: 1, maxValue: 3 });
  });

  it('größere Sprünge vergrößern die Abschnitte', () => {
    const s = weightChartScale([90, 75]);
    expect(s.yAxisOffset).toBe(74);
    expect(s.yAxisOffset + s.maxValue).toBeGreaterThanOrEqual(91);
  });
});

describe('weightChartSpacing', () => {
  it('verteilt alle Punkte auf die verfügbare Breite', () => {
    expect(weightChartSpacing(5, 300, 12)).toBeCloseTo(69);
    expect(weightChartSpacing(20, 300, 12) * 19 + 24).toBeCloseTo(300);
    expect(weightChartSpacing(1, 300, 12)).toBe(0);
  });
});

describe('weightLabelStep', () => {
  it('höchstens etwa fünf Datumsangaben', () => {
    expect(weightLabelStep(4)).toBe(1);
    expect(weightLabelStep(20)).toBe(4);
  });
});
