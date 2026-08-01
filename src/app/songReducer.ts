import type {
  Section,
  Song,
  Subdivision,
  TempoChange,
  TempoPosition,
  TimeSignature,
  Track,
} from '../domain';
import {
  cloneSong,
  createDefaultSong,
  createNote,
  createSection,
  createTrack,
  compareTempoPos,
  sortTempoChanges,
  stepsInBeat,
  beatsInSection,
  normalizeBeatSubdivisions,
} from '../domain';
import { refKey, parseRefKey, type NoteRef } from './noteRef';

export type SelectMode = 'replace' | 'add' | 'remove' | 'toggle';

export interface AppState {
  song: Song;
  /** Section currently being edited. */
  currentSectionId: string;
  /** Selected note cells, by refKey. */
  selection: Set<string>;
}

export type Action =
  | { type: 'LOAD_SONG'; song: Song }
  | { type: 'NEW_SONG' }
  | { type: 'SET_TITLE'; title: string }
  | { type: 'SET_CURRENT_SECTION'; sectionId: string }
  | { type: 'TOGGLE_NOTE'; ref: NoteRef; timbreId?: string }
  | { type: 'SET_TRACK_VOLUME'; sectionId: string; trackId: string; volume: number }
  | { type: 'TOGGLE_MUTE'; sectionId: string; trackId: string }
  | { type: 'ADD_TRACK'; sectionId: string; instrumentId: string }
  | { type: 'REMOVE_TRACK'; sectionId: string; trackId: string }
  | { type: 'REORDER_TRACK'; sectionId: string; from: number; to: number }
  | { type: 'RENAME_TRACK'; sectionId: string; trackId: string; name: string }
  | { type: 'ADD_SECTION' }
  | { type: 'REMOVE_SECTION'; sectionId: string }
  | { type: 'RENAME_SECTION'; sectionId: string; name: string }
  | { type: 'SET_SECTION_BARS'; sectionId: string; bars: number }
  | { type: 'SET_BEAT_SUBDIVISION'; sectionId: string; beatIndex: number; subdivision: Subdivision }
  | { type: 'ADD_TO_ARRANGEMENT'; sectionId: string }
  | { type: 'REMOVE_FROM_ARRANGEMENT'; index: number }
  | { type: 'MOVE_ARRANGEMENT'; from: number; to: number }
  | { type: 'SET_TIME_SIGNATURE'; timeSignature: TimeSignature }
  | { type: 'SET_TEMPO'; position: TempoPosition; bpm: number }
  | { type: 'REMOVE_TEMPO'; position: TempoPosition }
  | { type: 'SET_NOTE_VOLUME_SELECTION'; volume: number }
  | { type: 'SET_TIMBRE_SELECTION'; timbreId: string }
  | { type: 'SELECT'; refs: NoteRef[]; mode: SelectMode }
  | { type: 'CLEAR_SELECTION' };

export function initState(song: Song): AppState {
  return {
    song,
    currentSectionId: song.arrangement[0] ?? song.sections[0]?.id ?? '',
    selection: new Set(),
  };
}

// ---- helpers ----

function findSection(song: Song, id: string): Section | undefined {
  return song.sections.find((s) => s.id === id);
}
function findTrack(section: Section, id: string): Track | undefined {
  return section.tracks.find((t) => t.id === id);
}

/** Drop notes that fall outside the section's current beat/step bounds. */
function pruneSectionNotes(section: Section, ts: TimeSignature): void {
  const beats = beatsInSection(section, ts);
  for (const track of section.tracks) {
    track.notes = track.notes.filter((n) => {
      if (n.beat < 0 || n.beat >= beats) return false;
      const sub = section.beatSubdivisions[n.beat];
      return sub ? n.step < stepsInBeat(sub) : false;
    });
  }
}

/** Keep only selection keys that point at a real note. */
function pruneSelection(state: AppState): Set<string> {
  const out = new Set<string>();
  for (const key of state.selection) {
    const r = parseRefKey(key);
    const section = findSection(state.song, r.sectionId);
    const track = section && findTrack(section, r.trackId);
    if (track && track.notes.some((n) => n.beat === r.beat && n.step === r.step)) {
      out.add(key);
    }
  }
  return out;
}

function withSong(state: AppState, mutate: (song: Song) => void): AppState {
  const song = cloneSong(state.song);
  mutate(song);
  const next: AppState = { ...state, song };
  next.selection = pruneSelection(next);
  // Keep currentSectionId valid.
  if (!findSection(song, next.currentSectionId)) {
    next.currentSectionId = song.arrangement[0] ?? song.sections[0]?.id ?? '';
  }
  return next;
}

// ---- reducer ----

export function songReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'LOAD_SONG':
      return initState(action.song);
    case 'NEW_SONG':
      return initState(createDefaultSong());

    case 'SET_TITLE':
      return withSong(state, (s) => {
        s.title = action.title;
      });

    case 'SET_CURRENT_SECTION':
      return { ...state, currentSectionId: action.sectionId };

    case 'TOGGLE_NOTE':
      return withSong(state, (s) => {
        const section = findSection(s, action.ref.sectionId);
        const track = section && findTrack(section, action.ref.trackId);
        if (!track) return;
        const i = track.notes.findIndex(
          (n) => n.beat === action.ref.beat && n.step === action.ref.step,
        );
        if (i >= 0) track.notes.splice(i, 1);
        else
          track.notes.push(
            createNote(action.ref.beat, action.ref.step, { timbreId: action.timbreId }),
          );
      });

    case 'SET_TRACK_VOLUME':
      return withSong(state, (s) => {
        const t = findTrack(findSection(s, action.sectionId)!, action.trackId);
        if (t) t.volume = action.volume;
      });

    case 'TOGGLE_MUTE':
      return withSong(state, (s) => {
        const t = findTrack(findSection(s, action.sectionId)!, action.trackId);
        if (t) t.muted = !t.muted;
      });

    case 'ADD_TRACK':
      return withSong(state, (s) => {
        const section = findSection(s, action.sectionId);
        if (section) section.tracks.push(createTrack(action.instrumentId));
      });

    case 'REMOVE_TRACK':
      return withSong(state, (s) => {
        const section = findSection(s, action.sectionId);
        if (section) section.tracks = section.tracks.filter((t) => t.id !== action.trackId);
      });

    case 'REORDER_TRACK':
      return withSong(state, (s) => {
        const section = findSection(s, action.sectionId);
        if (section) moveInPlace(section.tracks, action.from, action.to);
      });

    case 'RENAME_TRACK':
      return withSong(state, (s) => {
        const t = findTrack(findSection(s, action.sectionId)!, action.trackId);
        if (t) t.name = action.name;
      });

    case 'ADD_SECTION':
      return withSong(state, (s) => {
        const section = createSection(
          nextSectionName(s),
          1,
          s.timeSignature.beatsPerBar,
          { type: 'straight', count: 4 },
        );
        s.sections.push(section);
        s.arrangement.push(section.id);
      });

    case 'REMOVE_SECTION':
      return withSong(state, (s) => {
        if (s.sections.length <= 1) return; // keep at least one
        s.sections = s.sections.filter((x) => x.id !== action.sectionId);
        s.arrangement = s.arrangement.filter((id) => id !== action.sectionId);
        if (s.arrangement.length === 0 && s.sections[0]) s.arrangement.push(s.sections[0].id);
      });

    case 'RENAME_SECTION':
      return withSong(state, (s) => {
        const section = findSection(s, action.sectionId);
        if (section) section.name = action.name;
      });

    case 'SET_SECTION_BARS':
      return withSong(state, (s) => {
        const section = findSection(s, action.sectionId);
        if (!section) return;
        section.bars = Math.max(1, Math.floor(action.bars));
        section.beatSubdivisions = normalizeBeatSubdivisions(section, s.timeSignature);
        pruneSectionNotes(section, s.timeSignature);
      });

    case 'SET_BEAT_SUBDIVISION':
      return withSong(state, (s) => {
        const section = findSection(s, action.sectionId);
        if (!section) return;
        section.beatSubdivisions[action.beatIndex] = { ...action.subdivision };
        pruneSectionNotes(section, s.timeSignature);
      });

    case 'ADD_TO_ARRANGEMENT':
      return withSong(state, (s) => {
        if (findSection(s, action.sectionId)) s.arrangement.push(action.sectionId);
      });

    case 'REMOVE_FROM_ARRANGEMENT':
      return withSong(state, (s) => {
        if (s.arrangement.length <= 1) return;
        s.arrangement.splice(action.index, 1);
      });

    case 'MOVE_ARRANGEMENT':
      return withSong(state, (s) => {
        moveInPlace(s.arrangement, action.from, action.to);
      });

    case 'SET_TIME_SIGNATURE':
      return withSong(state, (s) => {
        s.timeSignature = { ...action.timeSignature };
        for (const section of s.sections) {
          section.beatSubdivisions = normalizeBeatSubdivisions(section, s.timeSignature);
          pruneSectionNotes(section, s.timeSignature);
        }
      });

    case 'SET_TEMPO':
      return withSong(state, (s) => {
        const i = s.tempoChanges.findIndex(
          (c) => compareTempoPos(c.position, action.position) === 0,
        );
        const change: TempoChange = { position: { ...action.position }, bpm: action.bpm };
        if (i >= 0) s.tempoChanges[i] = change;
        else s.tempoChanges.push(change);
        s.tempoChanges = sortTempoChanges(s.tempoChanges);
      });

    case 'REMOVE_TEMPO':
      return withSong(state, (s) => {
        // Never remove the song-start anchor.
        if (action.position.arrangementIndex === 0 && action.position.beat === 0) return;
        s.tempoChanges = s.tempoChanges.filter(
          (c) => compareTempoPos(c.position, action.position) !== 0,
        );
      });

    case 'SET_NOTE_VOLUME_SELECTION':
      return withSong(state, (s) => {
        forEachSelectedNote(s, state.selection, (n) => {
          n.volume = action.volume;
        });
      });

    case 'SET_TIMBRE_SELECTION':
      return withSong(state, (s) => {
        forEachSelectedNote(s, state.selection, (n) => {
          n.timbreId = action.timbreId;
        });
      });

    case 'SELECT':
      return { ...state, selection: applySelect(state.selection, action.refs, action.mode) };

    case 'CLEAR_SELECTION':
      return state.selection.size ? { ...state, selection: new Set() } : state;

    default:
      return state;
  }
}

// ---- selection / util ----

function applySelect(
  current: Set<string>,
  refs: NoteRef[],
  mode: SelectMode,
): Set<string> {
  const keys = refs.map(refKey);
  if (mode === 'replace') return new Set(keys);
  const next = new Set(current);
  for (const k of keys) {
    if (mode === 'add') next.add(k);
    else if (mode === 'remove') next.delete(k);
    else if (mode === 'toggle') {
      if (next.has(k)) next.delete(k);
      else next.add(k);
    }
  }
  return next;
}

function forEachSelectedNote(
  song: Song,
  selection: Set<string>,
  fn: (note: import('../domain').Note) => void,
): void {
  for (const key of selection) {
    const r = parseRefKey(key);
    const section = song.sections.find((s) => s.id === r.sectionId);
    const track = section?.tracks.find((t) => t.id === r.trackId);
    const note = track?.notes.find((n) => n.beat === r.beat && n.step === r.step);
    if (note) fn(note);
  }
}

function moveInPlace<T>(arr: T[], from: number, to: number): void {
  if (from < 0 || from >= arr.length || to < 0 || to >= arr.length) return;
  const [item] = arr.splice(from, 1);
  arr.splice(to, 0, item);
}

function nextSectionName(song: Song): string {
  // A, B, C, ... then Section N.
  const used = new Set(song.sections.map((s) => s.name));
  for (let i = 0; i < 26; i += 1) {
    const c = String.fromCharCode(65 + i);
    if (!used.has(c)) return c;
  }
  return `Section ${song.sections.length + 1}`;
}
