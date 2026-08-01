import { useEffect, useState } from 'react';
import { useApp } from '../app/AppProvider';
import { createSave } from '../persistence';
import { TopBar } from './TopBar';
import { Arrangement } from './Arrangement';
import { Sequencer } from './Sequencer';
import { SelectionPanel } from './SelectionPanel';
import { SaveLoadModal } from './SaveLoadModal';

function isEditable(el: EventTarget | null): boolean {
  const t = el as HTMLElement | null;
  if (!t) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
}

export function App() {
  const {
    toggle,
    notice,
    setNotice,
    fromSharedLink,
    dismissSharedNotice,
    state,
    refreshSaves,
    unlocked,
    audioReady,
  } = useApp();
  const [showSaves, setShowSaves] = useState(false);

  // Spacebar toggles play/stop (unless typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isEditable(e.target)) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  // Auto-dismiss transient notices.
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice, setNotice]);

  const loading = unlocked && !audioReady;

  return (
    <div className="app">
      <TopBar onOpenSaves={() => setShowSaves(true)} />

      <main>
        {notice && (
          <div className="notice" role="status">
            <span>{notice}</span>
            <span style={{ flex: 1 }} />
            <button className="ghost" onClick={() => setNotice(null)}>
              ✕
            </button>
          </div>
        )}

        {fromSharedLink && (
          <div className="notice share" role="status">
            <span>You opened a shared song. It’s loaded and autosaving.</span>
            <span style={{ flex: 1 }} />
            <button
              onClick={() => {
                createSave(state.song.title, state.song);
                refreshSaves();
                setNotice('Saved to your songs.');
                dismissSharedNotice();
              }}
            >
              Save to my songs
            </button>
            <button className="ghost" onClick={dismissSharedNotice}>
              Keep working
            </button>
          </div>
        )}

        {loading && (
          <div className="notice" role="status">
            <span>Loading sounds…</span>
          </div>
        )}

        <Arrangement />
        <SelectionPanel />
        <Sequencer />

        <p className="muted-label" style={{ textAlign: 'center', marginTop: '0.5rem' }}>
          Tip: press <kbd>Space</kbd> to play/stop · click cells to add hits · drag a box to select ·
          Shift-click to multi-select.
        </p>
      </main>

      {showSaves && <SaveLoadModal onClose={() => setShowSaves(false)} />}
    </div>
  );
}
