import { describe, it, expect } from 'vitest';
import { buildTimeline, positionToTime } from './timing';
import { createSection } from './song';
import type { Song } from './types';

/** One section, `beats` beats, one step per beat (count 1). */
function makeFlatSong(beats: number, tempoChanges: Song['tempoChanges']): Song {
  const section = createSection('A', beats, 1, { type: 'straight', count: 1 });
  return {
    schemaVersion: 1,
    title: 't',
    packId: 'default',
    timeSignature: { beatsPerBar: 1, beatUnit: 4 },
    arrangement: [section.id],
    sections: [section],
    tempoChanges,
  };
}

describe('buildTimeline across two tempo segments', () => {
  // 8 beats at 120 BPM (0.5s each) then 8 beats at 90 BPM (0.6667s each).
  const song = makeFlatSong(16, [
    { position: { arrangementIndex: 0, beat: 0, step: 0 }, bpm: 120 },
    { position: { arrangementIndex: 0, beat: 8, step: 0 }, bpm: 90 },
  ]);
  const tl = buildTimeline(song);

  it('starts at zero', () => {
    expect(positionToTime(tl, 0, 0, 0)).toBe(0);
  });

  it('reaches 4.0s after 8 beats at 120 BPM', () => {
    expect(positionToTime(tl, 0, 8, 0)!).toBeCloseTo(4.0, 9);
  });

  it('integrates the 90 BPM segment (beat 12 = 4.0 + 4*0.6667)', () => {
    expect(positionToTime(tl, 0, 12, 0)!).toBeCloseTo(4.0 + 4 * (60 / 90), 9);
  });

  it('total duration = 4.0 + 8 * (60/90)', () => {
    expect(tl.totalDuration).toBeCloseTo(4.0 + 8 * (60 / 90), 9);
  });

  it('each slot carries the tempo active at its position', () => {
    expect(tl.slots[7].bpm).toBe(120);
    expect(tl.slots[8].bpm).toBe(90);
  });
});

describe('buildTimeline with mixed subdivisions', () => {
  const section = createSection('A', 2, 1, { type: 'straight', count: 4 });
  // beat 0 stays straight/4; beat 1 becomes a triplet/3.
  section.beatSubdivisions[1] = { type: 'triplet', count: 3 };
  const song: Song = {
    schemaVersion: 1,
    title: 't',
    packId: 'default',
    timeSignature: { beatsPerBar: 1, beatUnit: 4 },
    arrangement: [section.id],
    sections: [section],
    tempoChanges: [{ position: { arrangementIndex: 0, beat: 0, step: 0 }, bpm: 120 }],
  };
  const tl = buildTimeline(song);

  it('produces 4 + 3 = 7 step slots', () => {
    expect(tl.slots.length).toBe(7);
  });

  it('straight steps are beatDuration/4, triplet steps beatDuration/3', () => {
    // beatDuration at 120 BPM = 0.5s
    expect(tl.slots[0].duration).toBeCloseTo(0.5 / 4, 9);
    expect(tl.slots[4].duration).toBeCloseTo(0.5 / 3, 9);
  });

  it('beat 1 (triplet) starts at 0.5s', () => {
    expect(positionToTime(tl, 0, 1, 0)!).toBeCloseTo(0.5, 9);
  });

  it('total is one bar of two beats at 120 BPM = 1.0s', () => {
    expect(tl.totalDuration).toBeCloseTo(1.0, 9);
  });
});
