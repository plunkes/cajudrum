/** A reference to one grid cell across the song, used for selection. */
export interface NoteRef {
  sectionId: string;
  trackId: string;
  beat: number;
  step: number;
}

export function refKey(r: NoteRef): string {
  return `${r.sectionId}:${r.trackId}:${r.beat}:${r.step}`;
}

export function parseRefKey(key: string): NoteRef {
  const [sectionId, trackId, beat, step] = key.split(':');
  return { sectionId, trackId, beat: Number(beat), step: Number(step) };
}
