import type { Subdivision, Section, TimeSignature } from './types';

/** The four subdivisions offered in the UI, keyed for menus. */
export const SUBDIVISION_PRESETS: { label: string; value: Subdivision }[] = [
  { label: '1', value: { type: 'straight', count: 1 } },
  { label: '2', value: { type: 'straight', count: 2 } },
  { label: '4', value: { type: 'straight', count: 4 } },
  { label: '3 (triplet)', value: { type: 'triplet', count: 3 } },
  { label: '6 (triplet)', value: { type: 'triplet', count: 6 } },
];

export const DEFAULT_SUBDIVISION: Subdivision = { type: 'straight', count: 4 };

export function subdivisionKey(s: Subdivision): string {
  return `${s.type}:${s.count}`;
}

/** Number of grid steps in one beat. */
export function stepsInBeat(s: Subdivision): number {
  return Math.max(1, Math.floor(s.count));
}

/** Total beats in a section (bars * beatsPerBar). */
export function beatsInSection(section: Section, ts: TimeSignature): number {
  return section.bars * ts.beatsPerBar;
}

/**
 * Ensure a section's beatSubdivisions array matches its beat count. Returns a
 * new array (does not mutate). Missing beats get DEFAULT_SUBDIVISION.
 */
export function normalizeBeatSubdivisions(
  section: Section,
  ts: TimeSignature,
): Subdivision[] {
  const need = beatsInSection(section, ts);
  const out: Subdivision[] = [];
  for (let i = 0; i < need; i += 1) {
    out.push(section.beatSubdivisions[i] ?? { ...DEFAULT_SUBDIVISION });
  }
  return out;
}
