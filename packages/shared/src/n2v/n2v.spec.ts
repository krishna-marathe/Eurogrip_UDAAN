import { describe, expect, it } from 'vitest';
import { calculateN2VScore, formatInrFromPaise } from '../index';

describe('calculateN2VScore', () => {
  it('computes golden path score 5,5,4,4,3 -> 91', () => {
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

  it('rejects out-of-range ratings', () => {
    expect(() =>
      calculateN2VScore({
        need: 6,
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
