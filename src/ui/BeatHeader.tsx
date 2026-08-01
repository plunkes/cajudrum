import { useApp } from '../app/AppProvider';
import { SUBDIVISION_PRESETS, subdivisionKey } from '../domain';
import type { Section } from '../domain';

/** Header row: bar.beat labels plus a per-beat subdivision selector. */
export function BeatHeader({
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
  const { dispatch } = useApp();

  return (
    <div className="grid-row header-row">
      <div className="gutter" style={{ width: gutterWidth, minWidth: gutterWidth }}>
        <span className="muted-label">Beat / subdivision</span>
      </div>
      <div className="beats">
        {section.beatSubdivisions.map((sub, beat) => {
          const bar = Math.floor(beat / beatsPerBar) + 1;
          const beatInBar = (beat % beatsPerBar) + 1;
          const barStart = beat % beatsPerBar === 0;
          return (
            <div
              className={`beat-label${barStart ? ' bar-start' : ''}`}
              key={beat}
              style={{ width: beatWidth, minWidth: beatWidth }}
            >
              <span>
                {bar}.{beatInBar}
              </span>
              <select
                value={subdivisionKey(sub)}
                aria-label={`Subdivision for bar ${bar} beat ${beatInBar}`}
                onChange={(e) => {
                  const preset = SUBDIVISION_PRESETS.find((p) => subdivisionKey(p.value) === e.target.value);
                  if (preset)
                    dispatch({
                      type: 'SET_BEAT_SUBDIVISION',
                      sectionId: section.id,
                      beatIndex: beat,
                      subdivision: preset.value,
                    });
                }}
              >
                {SUBDIVISION_PRESETS.map((p) => (
                  <option key={subdivisionKey(p.value)} value={subdivisionKey(p.value)}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
}
