import { describe, it, expect } from 'vitest';
import { noteGain, clamp01 } from './volume';

describe('noteGain', () => {
  it('multiplies track and note volume (worked example)', () => {
    // Surdo track at 0.5.
    // Selected notes at base volume 0.5 -> 0.5 * 0.5 = 0.25.
    expect(noteGain(0.5, 0.5)).toBe(0.25);
    // Unselected notes keep note volume 1 -> 0.5 * 1 = 0.5.
    expect(noteGain(0.5, 1)).toBe(0.5);
  });

  it('defaults to unity when both are 1', () => {
    expect(noteGain(1, 1)).toBe(1);
  });

  it('clamps out-of-range inputs', () => {
    expect(noteGain(2, 1)).toBe(1);
    expect(noteGain(-1, 1)).toBe(0);
    expect(noteGain(1, 5)).toBe(1);
  });
});

describe('clamp01', () => {
  it('clamps and handles NaN', () => {
    expect(clamp01(0.3)).toBe(0.3);
    expect(clamp01(-0.2)).toBe(0);
    expect(clamp01(1.7)).toBe(1);
    expect(clamp01(NaN)).toBe(0);
  });
});
