import { useApp } from '../app/AppProvider';
import { findInstrument, findPack, resolveTimbre } from '../library';
import type { Section, Track } from '../domain';

/**
 * Left gutter for one track: instrument name (editable), volume, mute,
 * default-timbre "brush" selector, reorder and remove.
 */
export function TrackGutter({
  section,
  track,
  index,
  count,
  brushTimbre,
  onBrushChange,
}: {
  section: Section;
  track: Track;
  index: number;
  count: number;
  brushTimbre: string | undefined;
  onBrushChange: (timbreId: string) => void;
}) {
  const { dispatch, state, manifest, preview, missingFiles } = useApp();
  const pack = manifest ? findPack(manifest, state.song.packId) : undefined;
  const instrument = findInstrument(pack, track.instrumentId);
  const displayName = track.name ?? instrument?.name ?? track.instrumentId;
  const defaultFile = resolveTimbre(instrument, brushTimbre)?.file;
  const sampleMissing = defaultFile ? missingFiles.has(defaultFile) : false;

  return (
    <div className="gutter">
      <div className="g-top">
        <input
          className="g-name"
          type="text"
          value={displayName}
          aria-label={`Track name for ${instrument?.name ?? track.instrumentId}`}
          onChange={(e) =>
            dispatch({ type: 'RENAME_TRACK', sectionId: section.id, trackId: track.id, name: e.target.value })
          }
        />
        {sampleMissing && (
          <span
            className="missing-badge"
            title="No audio file found for this instrument — it will play silently. Drop a file in and reload."
            aria-label="Missing sample"
          >
            ⚠
          </span>
        )}
        <button
          className="iconbtn"
          title="Move up"
          aria-label="Move track up"
          disabled={index === 0}
          onClick={() => dispatch({ type: 'REORDER_TRACK', sectionId: section.id, from: index, to: index - 1 })}
        >
          ▲
        </button>
        <button
          className="iconbtn"
          title="Move down"
          aria-label="Move track down"
          disabled={index === count - 1}
          onClick={() => dispatch({ type: 'REORDER_TRACK', sectionId: section.id, from: index, to: index + 1 })}
        >
          ▼
        </button>
        <button
          className="iconbtn danger"
          title="Remove track"
          aria-label="Remove track"
          onClick={() => dispatch({ type: 'REMOVE_TRACK', sectionId: section.id, trackId: track.id })}
        >
          ✕
        </button>
      </div>
      <div className="g-controls">
        <button
          className={`iconbtn${track.muted ? ' toggle-on' : ''}`}
          title={track.muted ? 'Unmute' : 'Mute'}
          aria-pressed={track.muted}
          aria-label={track.muted ? 'Unmute track' : 'Mute track'}
          onClick={() => dispatch({ type: 'TOGGLE_MUTE', sectionId: section.id, trackId: track.id })}
        >
          {track.muted ? '🔇' : '🔊'}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={track.volume}
          aria-label={`${displayName} volume`}
          onChange={(e) =>
            dispatch({ type: 'SET_TRACK_VOLUME', sectionId: section.id, trackId: track.id, volume: Number(e.target.value) })
          }
        />
      </div>
      {instrument && instrument.timbres.length > 1 && (
        <select
          value={brushTimbre ?? instrument.defaultTimbre}
          aria-label={`Default stroke for ${displayName}`}
          onChange={(e) => {
            onBrushChange(e.target.value);
            preview(track.instrumentId, e.target.value);
          }}
        >
          {instrument.timbres.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
