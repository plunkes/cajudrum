import { describe, it, expect } from 'vitest';
import { songReducer, initState, type AppState } from './songReducer';
import { createDefaultSong, noteGain } from '../domain';

function makeState(): AppState {
  return initState(createDefaultSong());
}

describe('selection base-volume (worked example)', () => {
  it('sets note.volume on selected notes only, and gain stacks with track volume', () => {
    let state = makeState();
    const section = state.song.sections[0];
    const surdo = section.tracks.find((t) => t.instrumentId === 'surdo2')!;
    expect(surdo.notes.length).toBeGreaterThanOrEqual(2);

    // Track volume 0.5.
    state = songReducer(state, {
      type: 'SET_TRACK_VOLUME',
      sectionId: section.id,
      trackId: surdo.id,
      volume: 0.5,
    });

    // Select the first surdo note and set base volume 0.5.
    const first = surdo.notes[0];
    state = songReducer(state, {
      type: 'SELECT',
      mode: 'replace',
      refs: [{ sectionId: section.id, trackId: surdo.id, beat: first.beat, step: first.step }],
    });
    state = songReducer(state, { type: 'SET_NOTE_VOLUME_SELECTION', volume: 0.5 });

    const t = state.song.sections[0].tracks.find((x) => x.instrumentId === 'surdo2')!;
    const selected = t.notes.find((n) => n.beat === first.beat && n.step === first.step)!;
    const other = t.notes.find((n) => n.beat !== first.beat || n.step !== first.step)!;

    expect(selected.volume).toBe(0.5);
    expect(other.volume).toBe(1);
    expect(noteGain(t.volume, selected.volume)).toBe(0.25);
    expect(noteGain(t.volume, other.volume)).toBe(0.5);
  });
});

describe('subdivision changes prune out-of-range notes', () => {
  it('drops notes whose step no longer exists', () => {
    let state = makeState();
    const section = state.song.sections[0];
    // caixa has notes on steps 0..3 of each beat. Collapse beat 0 to count 1.
    state = songReducer(state, {
      type: 'SET_BEAT_SUBDIVISION',
      sectionId: section.id,
      beatIndex: 0,
      subdivision: { type: 'straight', count: 1 },
    });
    const t = state.song.sections[0].tracks.find((x) => x.instrumentId === 'caixa')!;
    const beat0 = t.notes.filter((n) => n.beat === 0);
    expect(beat0.every((n) => n.step < 1)).toBe(true);
  });
});

describe('tempo changes', () => {
  it('inserts and keeps changes sorted; protects the start anchor', () => {
    let state = makeState();
    state = songReducer(state, {
      type: 'SET_TEMPO',
      position: { arrangementIndex: 0, beat: 2, step: 0 },
      bpm: 130,
    });
    expect(state.song.tempoChanges.length).toBe(2);
    expect(state.song.tempoChanges[1].bpm).toBe(130);

    // Removing the start anchor is a no-op.
    state = songReducer(state, {
      type: 'REMOVE_TEMPO',
      position: { arrangementIndex: 0, beat: 0, step: 0 },
    });
    expect(state.song.tempoChanges.some((c) => c.position.beat === 0)).toBe(true);
  });
});
