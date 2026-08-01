import type {
  Note,
  Section,
  Song,
  Subdivision,
  TempoChange,
  Track,
} from './types';
import { SCHEMA_VERSION } from './types';
import { clamp01 } from './volume';

/**
 * Serialization + migration.
 *
 * The persisted/shared representation is JSON (compressed for URLs elsewhere).
 * `serializeSong` / `deserializeSong` are the stable round-trip pair. Old
 * documents pass through `migrate`, which upgrades any earlier schemaVersion to
 * the current one. Deserialization is defensive: bad input throws a typed error
 * rather than producing a half-built song.
 */

export class SongParseError extends Error {
  override name = 'SongParseError';
}

export function serializeSong(song: Song): string {
  return JSON.stringify(normalizeSong(song));
}

export function deserializeSong(json: string): Song {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (e) {
    throw new SongParseError(`Not valid JSON: ${(e as Error).message}`);
  }
  return migrate(raw);
}

/**
 * Upgrade a raw parsed object to a valid current-schema Song. Add a new `case`
 * per version bump; each step transforms vN -> vN+1.
 */
export function migrate(raw: unknown): Song {
  if (typeof raw !== 'object' || raw === null) {
    throw new SongParseError('Song must be an object');
  }
  const obj = raw as Record<string, unknown>;
  let version = typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 0;

  // Version 0 (pre-versioning) is treated as an unlabelled v1 payload.
  if (version === 0) version = 1;

  // Future migrations go here, e.g.:
  // if (version === 1) { obj = migrateV1toV2(obj); version = 2; }

  if (version > SCHEMA_VERSION) {
    throw new SongParseError(
      `Song schemaVersion ${version} is newer than supported ${SCHEMA_VERSION}`,
    );
  }

  return normalizeSong(coerceSong(obj));
}

/** Fill defaults and clamp so any accepted song is internally consistent. */
export function normalizeSong(song: Song): Song {
  return {
    schemaVersion: SCHEMA_VERSION,
    title: song.title || 'Untitled',
    packId: song.packId || 'default',
    timeSignature: {
      beatsPerBar: song.timeSignature.beatsPerBar,
      beatUnit: song.timeSignature.beatUnit,
    },
    arrangement: [...song.arrangement],
    sections: song.sections.map(normalizeSection),
    tempoChanges: song.tempoChanges.map(normalizeTempoChange),
  };
}

function normalizeSection(section: Section): Section {
  return {
    id: section.id,
    name: section.name,
    bars: section.bars,
    beatSubdivisions: section.beatSubdivisions.map(normalizeSubdivision),
    tracks: section.tracks.map(normalizeTrack),
  };
}

function normalizeTrack(track: Track): Track {
  const out: Track = {
    id: track.id,
    instrumentId: track.instrumentId,
    volume: clamp01(track.volume),
    muted: !!track.muted,
    notes: track.notes.map(normalizeNote),
  };
  if (track.name) out.name = track.name;
  return out;
}

function normalizeNote(note: Note): Note {
  const out: Note = {
    beat: note.beat,
    step: note.step,
    volume: clamp01(note.volume ?? 1),
  };
  if (note.timbreId) out.timbreId = note.timbreId;
  return out;
}

function normalizeSubdivision(s: Subdivision): Subdivision {
  return {
    type: s.type === 'triplet' ? 'triplet' : 'straight',
    count: Math.max(1, Math.floor(s.count)),
  };
}

function normalizeTempoChange(c: TempoChange): TempoChange {
  const pos: TempoChange['position'] = {
    arrangementIndex: c.position.arrangementIndex,
    beat: c.position.beat,
  };
  if (c.position.step !== undefined) pos.step = c.position.step;
  return { position: pos, bpm: c.bpm };
}

/** Validate the required shape, throwing SongParseError on anything missing. */
function coerceSong(obj: Record<string, unknown>): Song {
  const ts = obj.timeSignature as Record<string, unknown> | undefined;
  if (!ts || typeof ts.beatsPerBar !== 'number' || typeof ts.beatUnit !== 'number') {
    throw new SongParseError('Missing or invalid timeSignature');
  }
  if (!Array.isArray(obj.sections)) throw new SongParseError('Missing sections');
  if (!Array.isArray(obj.arrangement)) throw new SongParseError('Missing arrangement');
  if (!Array.isArray(obj.tempoChanges)) throw new SongParseError('Missing tempoChanges');
  return obj as unknown as Song;
}
