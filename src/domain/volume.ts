/**
 * Volume math. Two multiplicative layers, both on a 0..1 scale:
 *   final gain = track.volume * note.volume
 *
 * See the worked example in the spec:
 *   track 0.5, note 0.5  -> 0.25
 *   track 0.5, note 1.0  -> 0.5
 */

export function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0;
  if (v < 0) return 0;
  if (v > 1) return 1;
  return v;
}

/** Final playback gain for a note = track volume * note volume, clamped. */
export function noteGain(trackVolume: number, noteVolume: number): number {
  return clamp01(trackVolume) * clamp01(noteVolume);
}
