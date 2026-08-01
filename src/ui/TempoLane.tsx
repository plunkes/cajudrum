import { useApp } from '../app/AppProvider';
import type { Section } from '../domain';

/**
 * Inline tempo-change lane under the grid. Changes are anchored to the current
 * section's first occurrence in the arrangement (documented simplification:
 * per-occurrence tempo edits use the timeline markers). Each beat shows either
 * an existing BPM marker (click to edit, right-click / long name to remove) or
 * a faint "+" to insert one.
 */
export function TempoLane({
  section,
  beatsPerBar,
  beatWidth,
  gutterWidth,
}: {
  section: Section;
  beatsPerBar: number;
  beatWidth: number;
  gutterWidth: number;
}) {
  const { state, dispatch } = useApp();
  const { song } = state;
  const arrangementIndex = Math.max(0, song.arrangement.indexOf(section.id));

  const bpmAt = (beat: number): number | null => {
    const c = song.tempoChanges.find(
      (x) => x.position.arrangementIndex === arrangementIndex && x.position.beat === beat && (x.position.step ?? 0) === 0,
    );
    return c ? c.bpm : null;
  };

  const editBpm = (beat: number, current: number | null) => {
    const isAnchor = arrangementIndex === 0 && beat === 0;
    const raw = window.prompt(
      `BPM at bar ${Math.floor(beat / beatsPerBar) + 1} beat ${(beat % beatsPerBar) + 1}` +
        (current !== null && !isAnchor ? '  (blank to remove)' : ''),
      current !== null ? String(current) : '100',
    );
    if (raw === null) return;
    const trimmed = raw.trim();
    if (trimmed === '' && !isAnchor) {
      dispatch({ type: 'REMOVE_TEMPO', position: { arrangementIndex, beat, step: 0 } });
      return;
    }
    const bpm = Number(trimmed);
    if (!Number.isFinite(bpm) || bpm <= 0) return;
    dispatch({ type: 'SET_TEMPO', position: { arrangementIndex, beat, step: 0 }, bpm: Math.round(bpm) });
  };

  return (
    <div className="grid-row tempo-lane">
      <div className="gutter" style={{ width: gutterWidth, minWidth: gutterWidth }}>
        <span className="muted-label">Tempo (BPM)</span>
      </div>
      <div className="beats">
        {section.beatSubdivisions.map((_, beat) => {
          const bpm = bpmAt(beat);
          const barStart = beat % beatsPerBar === 0;
          return (
            <div
              className={`beat${barStart ? ' bar-start' : ''}`}
              key={beat}
              style={{ width: beatWidth, minWidth: beatWidth }}
            >
              {bpm !== null ? (
                <button
                  className="tempo-marker"
                  title="Edit tempo change"
                  onClick={() => editBpm(beat, bpm)}
                >
                  ♩={bpm}
                </button>
              ) : (
                <button
                  className="tempo-cell-btn"
                  title="Add tempo change"
                  aria-label={`Add tempo change at beat ${beat + 1}`}
                  onClick={() => editBpm(beat, null)}
                >
                  +
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
