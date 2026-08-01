import { useState } from 'react';
import { useApp } from '../app/AppProvider';
import { findPack } from '../library';

export function Arrangement() {
  const { state, dispatch, manifest } = useApp();
  const { song, currentSectionId } = state;
  const pack = manifest ? findPack(manifest, song.packId) : undefined;
  const [instrumentId, setInstrumentId] = useState('');

  const currentSection = song.sections.find((s) => s.id === currentSectionId);
  const sectionName = (id: string) => song.sections.find((s) => s.id === id)?.name ?? '?';

  return (
    <div className="panel panel-pad" style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
      <div>
        <p className="section-title">Arrangement</p>
        <div className="arrangement">
          {song.arrangement.map((sid, i) => (
            <span key={i} className={`chip${sid === currentSectionId ? ' current' : ''}`}>
              <button
                className="ghost"
                style={{ padding: '0 0.2rem', fontWeight: 700 }}
                title="Edit this section"
                onClick={() => dispatch({ type: 'SET_CURRENT_SECTION', sectionId: sid })}
              >
                {sectionName(sid)}
              </button>
              <button
                title="Move left"
                aria-label="Move section left"
                disabled={i === 0}
                onClick={() => dispatch({ type: 'MOVE_ARRANGEMENT', from: i, to: i - 1 })}
              >
                ‹
              </button>
              <button
                title="Move right"
                aria-label="Move section right"
                disabled={i === song.arrangement.length - 1}
                onClick={() => dispatch({ type: 'MOVE_ARRANGEMENT', from: i, to: i + 1 })}
              >
                ›
              </button>
              <button
                title="Remove from arrangement"
                aria-label="Remove from arrangement"
                disabled={song.arrangement.length <= 1}
                onClick={() => dispatch({ type: 'REMOVE_FROM_ARRANGEMENT', index: i })}
              >
                ✕
              </button>
            </span>
          ))}
          <button className="ghost" onClick={() => dispatch({ type: 'ADD_SECTION' })} title="Create a new section">
            + New section
          </button>
        </div>
      </div>

      <div className="row">
        <span className="muted-label">Repeat section:</span>
        {song.sections.map((s) => (
          <button key={s.id} className="ghost" onClick={() => dispatch({ type: 'ADD_TO_ARRANGEMENT', sectionId: s.id })}>
            + {s.name}
          </button>
        ))}
      </div>

      {currentSection && (
        <div className="row" style={{ borderTop: '1px solid var(--line)', paddingTop: '0.6rem' }}>
          <span className="muted-label">Editing:</span>
          <input
            type="text"
            value={currentSection.name}
            aria-label="Section name"
            style={{ width: '6rem' }}
            onChange={(e) => dispatch({ type: 'RENAME_SECTION', sectionId: currentSection.id, name: e.target.value })}
          />
          <label className="muted-label">
            Bars{' '}
            <input
              type="number"
              min={1}
              max={16}
              value={currentSection.bars}
              aria-label="Bars in section"
              style={{ width: '4rem' }}
              onChange={(e) => dispatch({ type: 'SET_SECTION_BARS', sectionId: currentSection.id, bars: Number(e.target.value) })}
            />
          </label>
          <button
            className="danger ghost"
            disabled={song.sections.length <= 1}
            onClick={() => dispatch({ type: 'REMOVE_SECTION', sectionId: currentSection.id })}
          >
            Delete section
          </button>

          <span className="spacer" style={{ flex: 1 }} />

          <select value={instrumentId} onChange={(e) => setInstrumentId(e.target.value)} aria-label="Instrument to add">
            <option value="">Add instrument…</option>
            {pack?.instruments.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
              </option>
            ))}
          </select>
          <button
            className="primary"
            disabled={!instrumentId}
            onClick={() => {
              if (instrumentId) {
                dispatch({ type: 'ADD_TRACK', sectionId: currentSection.id, instrumentId });
                setInstrumentId('');
              }
            }}
          >
            Add track
          </button>
        </div>
      )}
    </div>
  );
}
