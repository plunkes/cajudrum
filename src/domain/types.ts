/**
 * Cajudrum domain types.
 *
 * Pure, serializable data model. No React, no Web Audio. Everything here is
 * plain data so it can be unit-tested and round-tripped through JSON / URL
 * strings. Keep this schema stable and versioned (see serialization.ts).
 */

/** Current persisted schema version. Bump when the shape changes and add a
 *  migration in serialization.ts. */
export const SCHEMA_VERSION = 1;

export type SubdivisionType = 'straight' | 'triplet';

/**
 * How one beat is divided into grid steps.
 * - straight: `count` equal steps (e.g. 4 -> sixteenths, 2 -> eighths).
 * - triplet:  `count` equal steps of a triplet feel (e.g. 3 -> eighth triplets).
 * Steps always evenly divide the beat: a step lasts (beatDuration / count).
 */
export interface Subdivision {
  type: SubdivisionType;
  count: number;
}

/** A single active hit in a track. */
export interface Note {
  /** 0-based beat index within the owning section (0 .. beatsInSection-1). */
  beat: number;
  /** 0-based step index within that beat's subdivision (0 .. count-1). */
  step: number;
  /** Which timbre/stroke of the instrument to play. Falls back to the
   *  instrument's default timbre when omitted. */
  timbreId?: string;
  /** Per-note volume, 0..1. Multiplies with track volume. Default 1. */
  volume: number;
}

export interface Track {
  id: string;
  instrumentId: string;
  /** Optional custom display name; falls back to the instrument name. */
  name?: string;
  /** Track volume, 0..1. Default 1. */
  volume: number;
  muted: boolean;
  notes: Note[];
}

export interface Section {
  id: string;
  name: string;
  bars: number;
  /**
   * One entry per beat in the section. Length must equal
   * bars * song.timeSignature.beatsPerBar.
   */
  beatSubdivisions: Subdivision[];
  tracks: Track[];
}

export interface TimeSignature {
  beatsPerBar: number;
  beatUnit: number;
}

/**
 * Anchors a tempo change to an occurrence in the arrangement so it survives
 * repeated sections. `beat` is within that section occurrence; `step` is
 * optional sub-beat placement.
 */
export interface TempoPosition {
  arrangementIndex: number;
  beat: number;
  step?: number;
}

export interface TempoChange {
  position: TempoPosition;
  bpm: number;
}

export interface Song {
  schemaVersion: number;
  title: string;
  packId: string;
  timeSignature: TimeSignature;
  /** Ordered list of section ids. A section may appear more than once. */
  arrangement: string[];
  sections: Section[];
  /**
   * Sorted tempo changes. There is always a change at the song start
   * (arrangementIndex 0, beat 0) defining the initial BPM.
   */
  tempoChanges: TempoChange[];
}
