import { useMemo } from 'react';
import { useApp } from '../app/AppProvider';
import { findInstrument, findPack } from '../library';
import { parseRefKey } from '../app/noteRef';

/** Contextual panel shown when notes are selected: base volume + timbre. */
export function SelectionPanel() {
  const { state, dispatch, manifest } = useApp();
  const { song, selection } = state;

  const info = useMemo(() => {
    const volumes: number[] = [];
    const instrumentIds = new Set<string>();
    for (const key of selection) {
      const r = parseRefKey(key);
      const section = song.sections.find((s) => s.id === r.sectionId);
      const track = section?.tracks.find((t) => t.id === r.trackId);
      const note = track?.notes.find((n) => n.beat === r.beat && n.step === r.step);
      if (note) {
        volumes.push(note.volume);
        if (track) instrumentIds.add(track.instrumentId);
      }
    }
    const allEqual = volumes.every((v) => v === volumes[0]);
    return {
      count: volumes.length,
      volume: allEqual && volumes.length ? volumes[0] : 1,
      mixed: !allEqual,
      instrumentIds: [...instrumentIds],
    };
  }, [selection, song]);

  if (selection.size === 0) return null;

  const pack = manifest ? findPack(manifest, song.packId) : undefined;
  const singleInstrument = info.instrumentIds.length === 1 ? findInstrument(pack, info.instrumentIds[0]) : undefined;

  return (
    <div className="panel panel-pad selpanel">
      <span className="count">{info.count} note{info.count === 1 ? '' : 's'} selected</span>

      <div className="slider-group">
        <label htmlFor="base-vol">Base volume</label>
        <input
          id="base-vol"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={info.volume}
          onChange={(e) => dispatch({ type: 'SET_NOTE_VOLUME_SELECTION', volume: Number(e.target.value) })}
        />
        <span style={{ fontVariantNumeric: 'tabular-nums', minWidth: '3ch' }}>
          {info.mixed ? '—' : info.volume.toFixed(2)}
        </span>
        <button onClick={() => dispatch({ type: 'SET_NOTE_VOLUME_SELECTION', volume: 1 })}>Reset to 1</button>
      </div>

      {singleInstrument && singleInstrument.timbres.length > 1 && (
        <div className="slider-group">
          <label htmlFor="sel-timbre">Stroke</label>
          <select
            id="sel-timbre"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) dispatch({ type: 'SET_TIMBRE_SELECTION', timbreId: e.target.value });
            }}
          >
            <option value="" disabled>
              Set stroke…
            </option>
            {singleInstrument.timbres.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <button className="ghost" onClick={() => dispatch({ type: 'CLEAR_SELECTION' })}>
        Clear selection
      </button>
    </div>
  );
}
