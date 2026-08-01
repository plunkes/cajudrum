import type { Song, TempoChange, TempoPosition } from './types';
import { stepsInBeat } from './subdivision';

/**
 * Timing / tempo-map math.
 *
 * The arrangement is flattened into an ordered list of "step slots". Each slot
 * is a fraction of a beat. Absolute audio-clock times are computed by
 * integrating step durations across the variable-tempo map — never by assuming
 * a constant BPM.
 *
 * A step lasts (60 / bpm) / count seconds, where `bpm` is the tempo active at
 * that step (step function from the tempo map) and `count` is the number of
 * steps in the beat.
 */

export interface StepSlot {
  /** Which occurrence in the arrangement this slot belongs to. */
  arrangementIndex: number;
  sectionId: string;
  /** 0-based beat index within the section occurrence. */
  beatInSection: number;
  /** 0-based step index within the beat. */
  step: number;
  /** Steps in this beat (from the beat's subdivision). */
  count: number;
  /** BPM active during this step. */
  bpm: number;
  /** Absolute start time in seconds from the top of the arrangement. */
  time: number;
  /** Duration of this step in seconds. */
  duration: number;
  /** Global step index across the whole arrangement. */
  index: number;
}

export interface Timeline {
  slots: StepSlot[];
  /** Total loop duration in seconds. */
  totalDuration: number;
  /** Map from "arrIndex:beat:step" -> global slot index, for note lookup. */
  slotByKey: Map<string, number>;
}

export const DEFAULT_BPM = 100;

export function positionKey(
  arrangementIndex: number,
  beat: number,
  step: number,
): string {
  return `${arrangementIndex}:${beat}:${step}`;
}

/**
 * Order tempo changes so they can be consumed left-to-right while walking the
 * timeline. Sort by (arrangementIndex, beat, step).
 */
export function sortTempoChanges(changes: TempoChange[]): TempoChange[] {
  return [...changes].sort((a, b) => compareTempoPos(a.position, b.position));
}

export function compareTempoPos(a: TempoPosition, b: TempoPosition): number {
  if (a.arrangementIndex !== b.arrangementIndex) {
    return a.arrangementIndex - b.arrangementIndex;
  }
  if (a.beat !== b.beat) return a.beat - b.beat;
  return (a.step ?? 0) - (b.step ?? 0);
}

/**
 * Build the flattened, tempo-integrated timeline for a song.
 *
 * The tempo active at a step is the bpm of the latest tempo change whose
 * position is <= that step's position. If no change precedes the first step,
 * DEFAULT_BPM is used.
 */
export function buildTimeline(song: Song): Timeline {
  const sectionById = new Map(song.sections.map((s) => [s.id, s]));
  const changes = sortTempoChanges(song.tempoChanges);

  const slots: StepSlot[] = [];
  const slotByKey = new Map<string, number>();

  let time = 0;
  let changeIdx = 0;
  let currentBpm = DEFAULT_BPM;
  // Apply any change anchored strictly before the very first step.
  // (Handled inside the loop via the "consume changes <= position" rule.)

  let globalIndex = 0;

  for (let arrIdx = 0; arrIdx < song.arrangement.length; arrIdx += 1) {
    const section = sectionById.get(song.arrangement[arrIdx]);
    if (!section) continue;
    const beats = section.beatSubdivisions;
    for (let beat = 0; beat < beats.length; beat += 1) {
      const count = stepsInBeat(beats[beat]);
      for (let step = 0; step < count; step += 1) {
        // Consume every tempo change whose position is <= this step.
        const here: TempoPosition = { arrangementIndex: arrIdx, beat, step };
        while (
          changeIdx < changes.length &&
          compareTempoPos(changes[changeIdx].position, here) <= 0
        ) {
          currentBpm = changes[changeIdx].bpm;
          changeIdx += 1;
        }
        const beatDuration = 60 / currentBpm;
        const duration = beatDuration / count;
        const key = positionKey(arrIdx, beat, step);
        slotByKey.set(key, globalIndex);
        slots.push({
          arrangementIndex: arrIdx,
          sectionId: section.id,
          beatInSection: beat,
          step,
          count,
          bpm: currentBpm,
          time,
          duration,
          index: globalIndex,
        });
        time += duration;
        globalIndex += 1;
      }
    }
  }

  return { slots, totalDuration: time, slotByKey };
}

/**
 * Absolute start time (seconds) of a position on the timeline, or null if the
 * position is not on the grid.
 */
export function positionToTime(
  timeline: Timeline,
  arrangementIndex: number,
  beat: number,
  step: number,
): number | null {
  const idx = timeline.slotByKey.get(positionKey(arrangementIndex, beat, step));
  if (idx === undefined) return null;
  return timeline.slots[idx].time;
}
