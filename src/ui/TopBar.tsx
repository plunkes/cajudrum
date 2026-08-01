import { useApp } from '../app/AppProvider';
import { initialBpm } from '../domain';
import { buildShareUrl } from '../persistence';

const TIME_SIGNATURES = [
  { label: '2/4', beatsPerBar: 2, beatUnit: 4 },
  { label: '3/4', beatsPerBar: 3, beatUnit: 4 },
  { label: '4/4', beatsPerBar: 4, beatUnit: 4 },
  { label: '6/8', beatsPerBar: 6, beatUnit: 8 },
];

export function TopBar({ onOpenSaves }: { onOpenSaves: () => void }) {
  const { state, dispatch, playing, toggle, loop, setLoop, setNotice } = useApp();
  const { song } = state;
  const bpm = initialBpm(song);
  const tsLabel = `${song.timeSignature.beatsPerBar}/${song.timeSignature.beatUnit}`;

  const share = async () => {
    const url = buildShareUrl(song);
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Share link copied to clipboard.');
    } catch {
      // Clipboard blocked — surface the URL so the user can copy manually.
      window.prompt('Copy this share link:', url);
    }
  };

  const newSong = () => {
    if (window.confirm('Start a new song? Your current work stays autosaved until you overwrite it.')) {
      dispatch({ type: 'NEW_SONG' });
    }
  };

  return (
    <header className="topbar">
      <span className="brand">
        <img className="logo" src="./favicon.svg" alt="" aria-hidden="true" />
        Cajudrum
      </span>

      <div className="transport" role="group" aria-label="Transport">
        <button className="primary" onClick={toggle} aria-label={playing ? 'Stop' : 'Play'}>
          {playing ? '■ Stop' : '► Play'}
        </button>
        <button
          className={loop ? 'toggle-on' : ''}
          aria-pressed={loop}
          onClick={() => setLoop(!loop)}
          title="Loop"
        >
          ↻ Loop
        </button>
        <span className="bpm-readout" title="Starting tempo">
          {bpm}
          <br />
          <small>BPM</small>
        </span>
      </div>

      <label className="muted-label">
        Time{' '}
        <select
          value={tsLabel}
          aria-label="Time signature"
          onChange={(e) => {
            const ts = TIME_SIGNATURES.find((t) => t.label === e.target.value);
            if (ts) dispatch({ type: 'SET_TIME_SIGNATURE', timeSignature: { beatsPerBar: ts.beatsPerBar, beatUnit: ts.beatUnit } });
          }}
        >
          {TIME_SIGNATURES.map((t) => (
            <option key={t.label} value={t.label}>
              {t.label}
            </option>
          ))}
        </select>
      </label>

      <input
        className="title-input"
        type="text"
        value={song.title}
        aria-label="Song title"
        onChange={(e) => dispatch({ type: 'SET_TITLE', title: e.target.value })}
      />

      <span className="spacer" />

      <button onClick={share} title="Copy a shareable link to this song">
        🔗 Share
      </button>
      <button onClick={onOpenSaves} title="Save and load songs">
        💾 Save / Load
      </button>
      <button onClick={newSong} title="Start a new song">
        ✚ New
      </button>
    </header>
  );
}
