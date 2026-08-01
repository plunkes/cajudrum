import type { Song } from '../domain';
import { buildTimeline, noteGain, type Timeline } from '../domain';
import {
  findInstrument,
  findPack,
  resolveTimbre,
  type Manifest,
} from '../library';

/** A single scheduled hit: when to play, which sample file, and at what gain. */
export interface NoteEvent {
  /** Seconds from the top of the arrangement loop. */
  time: number;
  file: string;
  gain: number;
  /** For debugging / display. */
  instrumentId: string;
}

export interface CompiledSong {
  timeline: Timeline;
  events: NoteEvent[];
  totalDuration: number;
}

/**
 * Flatten a song + manifest into a time-sorted list of note events.
 *
 * Notes live on sections; a section may appear several times in the
 * arrangement, so we emit one event per (arrangement occurrence, matching
 * note). Muted tracks and zero-gain notes are dropped. Gain bakes in
 * track.volume * note.volume at compile time — edits recompile (see engine).
 */
export function compileSong(song: Song, manifest: Manifest | null): CompiledSong {
  const timeline = buildTimeline(song);
  const events: NoteEvent[] = [];
  const pack = manifest ? findPack(manifest, song.packId) : undefined;
  const sectionById = new Map(song.sections.map((s) => [s.id, s]));

  for (const slot of timeline.slots) {
    const section = sectionById.get(slot.sectionId);
    if (!section) continue;
    for (const track of section.tracks) {
      if (track.muted) continue;
      const instrument = findInstrument(pack, track.instrumentId);
      for (const note of track.notes) {
        if (note.beat !== slot.beatInSection || note.step !== slot.step) continue;
        const gain = noteGain(track.volume, note.volume);
        if (gain <= 0) continue;
        const timbre = resolveTimbre(instrument, note.timbreId);
        if (!timbre) continue;
        events.push({
          time: slot.time,
          file: timbre.file,
          gain,
          instrumentId: track.instrumentId,
        });
      }
    }
  }

  events.sort((a, b) => a.time - b.time);
  return { timeline, events, totalDuration: timeline.totalDuration };
}
