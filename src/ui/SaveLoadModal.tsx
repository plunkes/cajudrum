import { useState } from 'react';
import { useApp } from '../app/AppProvider';
import { createSave, updateSave, renameSave, deleteSave } from '../persistence';
import { Modal } from './Modal';

export function SaveLoadModal({ onClose }: { onClose: () => void }) {
  const { state, dispatch, saves, refreshSaves, setNotice } = useApp();
  const { song } = state;
  const [name, setName] = useState(song.title);

  const saveNew = () => {
    createSave(name || song.title, song);
    refreshSaves();
    setNotice(`Saved “${name || song.title}”.`);
  };

  const fmt = (t: number) => new Date(t).toLocaleString();

  return (
    <Modal title="Save & load songs" onClose={onClose}>
      <div className="row">
        <input
          type="text"
          value={name}
          aria-label="Save name"
          placeholder="Song name"
          style={{ flex: 1 }}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="primary" onClick={saveNew}>
          Save current
        </button>
      </div>

      {saves.length === 0 ? (
        <p className="muted-label" style={{ marginTop: '1rem' }}>
          No saved songs yet. Save the current one above.
        </p>
      ) : (
        <ul className="save-list">
          {saves.map((s) => (
            <li key={s.id}>
              <span className="s-name">{s.name}</span>
              <span className="s-date">{fmt(s.savedAt)}</span>
              <button
                onClick={() => {
                  dispatch({ type: 'LOAD_SONG', song: s.song });
                  setNotice(`Loaded “${s.name}”.`);
                  onClose();
                }}
              >
                Load
              </button>
              <button
                onClick={() => {
                  updateSave(s.id, song);
                  refreshSaves();
                  setNotice(`Updated “${s.name}”.`);
                }}
                title="Overwrite this save with the current song"
              >
                Overwrite
              </button>
              <button
                onClick={() => {
                  const n = window.prompt('Rename save', s.name);
                  if (n) {
                    renameSave(s.id, n);
                    refreshSaves();
                  }
                }}
              >
                Rename
              </button>
              <button
                className="danger"
                onClick={() => {
                  if (window.confirm(`Delete “${s.name}”?`)) {
                    deleteSave(s.id);
                    refreshSaves();
                  }
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="modal-actions">
        <button onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}
