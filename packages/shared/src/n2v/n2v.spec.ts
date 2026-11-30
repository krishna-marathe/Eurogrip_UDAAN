import { describe, expect, it } from 'vitest';
import { calculateN2VScore, formatInrFromPaise } from '../index';

describe('calculateN2VScore', () => {
  it('computes golden path score 5,5,4,4,3 -> 91 (HIGH)', () => {
    const res = calculateN2VScore({
      need: 5,
      utilization: 5,
      businessImpact: 4,
      costEffectiveness: 4,
      priorHistory: 3,
    });
    expect(res.score).toBe(91);
    expect(res.tier).toBe('HIGH');
  });

  it('computes minimum (20, LOW) and maximum (100, HIGH) scores', () => {
    const minRes = calculateN2VScore({
      need: 1,
      utilization: 1,
      businessImpact: 1,
      costEffectiveness: 1,
      priorHistory: 1,
    });
    expect(minRes.score).toBe(20);
    expect(minRes.tier).toBe('LOW');

    const maxRes = calculateN2VScore({
      need: 5,
      utilization: 5,
      businessImpact: 5,
      costEffectiveness: 5,
      priorHistory: 5,
    });
    expect(maxRes.score).toBe(100);
    expect(maxRes.tier).toBe('HIGH');
  });

  it('defaults missing priorHistory to neutral 3', () => {
    const res = calculateN2VScore({
      need: 3,
      utilization: 3,
      businessImpact: 3,
      costEffectiveness: 3,
    });
    expect(res.normalizedHistory).toBe(3);
    expect(res.score).toBe(60);
    expect(res.tier).toBe('STANDARD');
  });

  it('enforces priority band boundaries (80, 79, 60, 59)', () => {
    // (35*4 + 25*4 + 20*4 + 15*4 + 5*4)/5 = 80
    expect(
      calculateN2VScore({
        need: 4,
        utilization: 4,
        businessImpact: 4,
        costEffectiveness: 4,
        priorHistory: 4,
      }).tier,
    ).toBe('HIGH');

    // (35*4 + 25*4 + 20*4 + 15*4 + 5*3)/5 = 79
    const b79 = calculateN2VScore({
      need: 4,
      utilization: 4,
      businessImpact: 4,
      costEffectiveness: 4,
      priorHistory: 3,
    });
    expect(b79.score).toBe(79);
    expect(b79.tier).toBe('STANDARD');

    // (35*3 + 25*3 + 20*3 + 15*3 + 5*2)/5 = 59
    const b59 = calculateN2VScore({
      need: 3,
      utilization: 3,
      businessImpact: 3,
      costEffectiveness: 3,
      priorHistory: 2,
    });
    expect(b59.score).toBe(59);
    expect(b59.tier).toBe('LOW');
  });

  it('rejects out-of-range and fractional ratings', () => {
    expect(() =>
      calculateN2VScore({
        need: 6,
        utilization: 3,
        businessImpact: 3,
        costEffectiveness: 3,
      }),
    ).toThrow(RangeError);

    expect(() =>
      calculateN2VScore({
        need: 4.5,
        utilization: 3,
        businessImpact: 3,
        costEffectiveness: 3,
      }),
    ).toThrow(RangeError);
  });
});

describe('formatInrFromPaise', () => {
  it('formats exact rupees without decimals', () => {
    expect(formatInrFromPaise(75000)).toBe('₹750');
  });
});
