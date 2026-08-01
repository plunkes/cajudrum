import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Song } from '../domain';
import { createDefaultSong } from '../domain';
import { AudioEngine } from '../audio';
import {
  loadManifest,
  findInstrument,
  findPack,
  resolveTimbre,
  packFiles,
  type Manifest,
} from '../library';
import {
  readSongFromHash,
  clearHash,
  readAutosave,
  writeAutosave,
  listSaves,
  type NamedSave,
} from '../persistence';
import { songReducer, initState, type AppState, type Action } from './songReducer';

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  engine: AudioEngine;
  manifest: Manifest | null;
  /** Samples for the current pack are decoded and ready. */
  audioReady: boolean;
  /** True once the AudioContext has been unlocked by a gesture. */
  unlocked: boolean;
  playing: boolean;
  loop: boolean;
  play: () => void;
  stop: () => void;
  toggle: () => void;
  setLoop: (on: boolean) => void;
  ensureUnlocked: () => Promise<void>;
  preview: (instrumentId: string, timbreId?: string) => void;
  /** Files that failed to load for the current pack (after unlock). */
  missingFiles: Set<string>;
  saves: NamedSave[];
  refreshSaves: () => void;
  /** Set when the current song was opened from a share link. */
  fromSharedLink: boolean;
  dismissSharedNotice: () => void;
  /** A user-visible transient notice (e.g. corrupt link recovered). */
  notice: string | null;
  setNotice: (msg: string | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

/** Decide the initial song: share link > autosave > default. */
function resolveInitialSong(): { song: Song; fromShared: boolean; notice: string | null } {
  try {
    const shared = readSongFromHash();
    if (shared) return { song: shared, fromShared: true, notice: null };
  } catch {
    // fall through to autosave, and surface a notice
    return {
      song: readAutosave() ?? createDefaultSong(),
      fromShared: false,
      notice: 'That share link could not be read — starting from your last song.',
    };
  }
  const auto = readAutosave();
  if (auto) return { song: auto, fromShared: false, notice: null };
  return { song: createDefaultSong(), fromShared: false, notice: null };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(resolveInitialSong, []);
  const [state, dispatch] = useReducer(songReducer, initial.song, initState);
  const engineRef = useRef<AudioEngine | null>(null);
  if (engineRef.current === null) engineRef.current = new AudioEngine();
  const engine = engineRef.current;

  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoopState] = useState(true);
  const [saves, setSaves] = useState<NamedSave[]>(() => listSaves());
  const [missingFiles, setMissingFiles] = useState<Set<string>>(new Set());

  const computeMissing = useCallback(() => {
    if (!manifest) return;
    const pack = findPack(manifest, state.song.packId);
    if (!pack) return;
    const missing = new Set<string>();
    for (const f of packFiles(pack)) if (engine.cache.isMissing(f)) missing.add(f);
    setMissingFiles(missing);
  }, [manifest, engine, state.song.packId]);
  const [fromSharedLink, setFromSharedLink] = useState(initial.fromShared);
  const [notice, setNotice] = useState<string | null>(initial.notice);

  // Load the manifest once.
  useEffect(() => {
    let alive = true;
    loadManifest()
      .then((m) => {
        if (!alive) return;
        engine.setManifest(m);
        setManifest(m);
        engine.setSong(state.song);
      })
      .catch((e: unknown) => {
        setNotice(`Could not load the sound library: ${(e as Error).message}`);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  // Keep the engine's song in sync with edits (live during playback).
  useEffect(() => {
    engine.setSong(state.song);
  }, [engine, state.song, manifest]);

  // Debounced autosave.
  useEffect(() => {
    const id = setTimeout(() => writeAutosave(state.song), 400);
    return () => clearTimeout(id);
  }, [state.song]);

  // Reflect engine play state (handles auto-stop at end of a non-looping song).
  useEffect(() => {
    let raf = 0;
    const poll = () => {
      setPlaying((p) => (p !== engine.isPlaying ? engine.isPlaying : p));
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  const ensureUnlocked = useCallback(async () => {
    if (unlocked) return;
    await engine.unlock(state.song);
    setUnlocked(true);
    setAudioReady(true);
    computeMissing();
  }, [engine, state.song, unlocked, computeMissing]);

  // Re-preload when the pack changes (after unlock).
  useEffect(() => {
    if (!unlocked) return;
    setAudioReady(false);
    engine.preloadForSong(state.song).then(() => {
      setAudioReady(true);
      computeMissing();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, unlocked, state.song.packId]);

  const play = useCallback(() => {
    void ensureUnlocked().then(() => {
      engine.setSong(state.song);
      engine.start();
      setPlaying(true);
    });
  }, [ensureUnlocked, engine, state.song]);

  const stop = useCallback(() => {
    engine.stop();
    setPlaying(false);
  }, [engine]);

  const toggle = useCallback(() => {
    if (engine.isPlaying) stop();
    else play();
  }, [engine, play, stop]);

  const setLoop = useCallback(
    (on: boolean) => {
      engine.setLoop(on);
      setLoopState(on);
    },
    [engine],
  );

  const preview = useCallback(
    (instrumentId: string, timbreId?: string) => {
      if (!manifest) return;
      const pack = findPack(manifest, state.song.packId);
      const instrument = findInstrument(pack, instrumentId);
      const timbre = resolveTimbre(instrument, timbreId);
      if (timbre) {
        void ensureUnlocked().then(() => engine.previewFile(timbre.file));
      }
    },
    [manifest, state.song.packId, engine, ensureUnlocked],
  );

  const refreshSaves = useCallback(() => setSaves(listSaves()), []);
  const dismissSharedNotice = useCallback(() => {
    setFromSharedLink(false);
    clearHash();
  }, []);

  const value: AppContextValue = {
    state,
    dispatch,
    engine,
    manifest,
    audioReady,
    unlocked,
    playing,
    loop,
    play,
    stop,
    toggle,
    setLoop,
    ensureUnlocked,
    preview,
    missingFiles,
    saves,
    refreshSaves,
    fromSharedLink,
    dismissSharedNotice,
    notice,
    setNotice,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
