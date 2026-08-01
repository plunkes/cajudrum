import type { Song } from '../domain';
import { serializeSong, deserializeSong } from '../domain';
import { makeId } from '../domain';

/**
 * Browser persistence: a single autosave slot plus a list of named saves, all
 * in localStorage. Every read is defensive — a corrupt entry is skipped/ignored
 * rather than crashing the app.
 */

const AUTOSAVE_KEY = 'cajudrum:autosave:v1';
const NAMED_KEY = 'cajudrum:saves:v1';

export interface NamedSave {
  id: string;
  name: string;
  savedAt: number;
  song: Song;
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Quota or disabled storage — ignore; the app still works in-memory.
  }
}

// ---- Autosave ----

export function writeAutosave(song: Song): void {
  safeSet(AUTOSAVE_KEY, serializeSong(song));
}

export function readAutosave(): Song | null {
  const raw = safeGet(AUTOSAVE_KEY);
  if (!raw) return null;
  try {
    return deserializeSong(raw);
  } catch {
    return null;
  }
}

export function clearAutosave(): void {
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    /* ignore */
  }
}

// ---- Named saves ----

interface StoredSave {
  id: string;
  name: string;
  savedAt: number;
  song: string; // serialized
}

function readRawSaves(): StoredSave[] {
  const raw = safeGet(NAMED_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredSave[]) : [];
  } catch {
    return [];
  }
}

function writeRawSaves(saves: StoredSave[]): void {
  safeSet(NAMED_KEY, JSON.stringify(saves));
}

export function listSaves(): NamedSave[] {
  const out: NamedSave[] = [];
  for (const s of readRawSaves()) {
    try {
      out.push({ id: s.id, name: s.name, savedAt: s.savedAt, song: deserializeSong(s.song) });
    } catch {
      // skip corrupt entry
    }
  }
  out.sort((a, b) => b.savedAt - a.savedAt);
  return out;
}

export function createSave(name: string, song: Song): NamedSave {
  const saves = readRawSaves();
  const entry: StoredSave = {
    id: makeId('save'),
    name: name.trim() || 'Untitled',
    savedAt: Date.now(),
    song: serializeSong(song),
  };
  saves.push(entry);
  writeRawSaves(saves);
  return { ...entry, song };
}

/** Overwrite the song of an existing save (keeps id/name), refreshing savedAt. */
export function updateSave(id: string, song: Song): void {
  const saves = readRawSaves();
  const idx = saves.findIndex((s) => s.id === id);
  if (idx < 0) return;
  saves[idx] = { ...saves[idx], song: serializeSong(song), savedAt: Date.now() };
  writeRawSaves(saves);
}

export function renameSave(id: string, name: string): void {
  const saves = readRawSaves();
  const idx = saves.findIndex((s) => s.id === id);
  if (idx < 0) return;
  saves[idx] = { ...saves[idx], name: name.trim() || saves[idx].name };
  writeRawSaves(saves);
}

export function deleteSave(id: string): void {
  writeRawSaves(readRawSaves().filter((s) => s.id !== id));
}
