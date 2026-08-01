import type {
  Note,
  Section,
  Song,
  Subdivision,
  TimeSignature,
  Track,
} from './types';
import { SCHEMA_VERSION } from './types';
import { makeId } from './ids';
import { DEFAULT_SUBDIVISION } from './subdivision';

export function createNote(
  beat: number,
  step: number,
  opts: { timbreId?: string; volume?: number } = {},
): Note {
  const note: Note = { beat, step, volume: opts.volume ?? 1 };
  if (opts.timbreId) note.timbreId = opts.timbreId;
  return note;
}

export function createTrack(instrumentId: string, notes: Note[] = []): Track {
  return {
    id: makeId('trk'),
    instrumentId,
    volume: 1,
    muted: false,
    notes,
  };
}

export function createSection(
  name: string,
  bars: number,
  beatsPerBar: number,
  subdivision: Subdivision = DEFAULT_SUBDIVISION,
  tracks: Track[] = [],
): Section {
  const beatCount = bars * beatsPerBar;
  const beatSubdivisions: Subdivision[] = [];
  for (let i = 0; i < beatCount; i += 1) beatSubdivisions.push({ ...subdivision });
  return {
    id: makeId('sec'),
    name,
    bars,
    beatSubdivisions,
    tracks,
  };
}

const DEFAULT_TS: TimeSignature = { beatsPerBar: 2, beatUnit: 4 };

/**
 * A small, immediately-playable samba groove. 2/4, two bars, sixteenths.
 * Beats 0..3 = the two bars. Patterns are deliberately light so a first-time
 * user hears a recognisable bateria feel on first Play.
 */
export function createDefaultSong(): Song {
  const beatsPerBar = DEFAULT_TS.beatsPerBar;

  // Helper to make notes from a 16-step boolean pattern (4 beats x 4 steps).
  const fromPattern = (pattern: string, timbreId?: string): Note[] => {
    const notes: Note[] = [];
    const cells = pattern.replace(/\s/g, '');
    for (let i = 0; i < cells.length; i += 1) {
      if (cells[i] === 'x' || cells[i] === 'X') {
        const beat = Math.floor(i / 4);
        const step = i % 4;
        notes.push(createNote(beat, step, timbreId ? { timbreId } : {}));
      }
    }
    return notes;
  };

  // Surdo: low pulse on the "2" of each bar (samba surdo marks beat 2).
  const surdo = createTrack('surdo2', fromPattern('.... X... .... X...', 'open'));
  // Caixa: steady sixteenth roll.
  const caixa = createTrack('caixa', fromPattern('xxxx xxxx xxxx xxxx'));
  // Tamborim: teleco-teco flavour.
  const tamborim = createTrack('tamborim', fromPattern('x.xx .xx. x.xx .xx.'));
  // Agogo alternating hi/lo.
  const agogo = createTrack('agogo', [
    ...fromPattern('x... x... x... x...', 'high'),
    ...fromPattern('..x. ..x. ..x. ..x.', 'low'),
  ]);
  // Chocalho shaker on offbeats.
  const chocalho = createTrack('chocalho', fromPattern('.x.x .x.x .x.x .x.x'));

  const section = createSection('A', 2, beatsPerBar, { type: 'straight', count: 4 }, [
    surdo,
    caixa,
    tamborim,
    agogo,
    chocalho,
  ]);

  return {
    schemaVersion: SCHEMA_VERSION,
    title: 'Untitled samba',
    packId: 'default',
    timeSignature: { ...DEFAULT_TS },
    arrangement: [section.id],
    sections: [section],
    tempoChanges: [{ position: { arrangementIndex: 0, beat: 0, step: 0 }, bpm: 100 }],
  };
}

/** Deep clone a song (structuredClone with JSON fallback for old runtimes). */
export function cloneSong(song: Song): Song {
  if (typeof structuredClone === 'function') return structuredClone(song);
  return JSON.parse(JSON.stringify(song)) as Song;
}

/** The BPM defined by the change at the song start (arrangementIndex 0, beat 0). */
export function initialBpm(song: Song): number {
  let best: number | null = null;
  for (const c of song.tempoChanges) {
    if (c.position.arrangementIndex === 0 && c.position.beat === 0) {
      best = c.bpm;
    }
  }
  return best ?? 100;
}
