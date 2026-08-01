# Cajudrum 🥁

An online **samba drum sequencer** for the browser — a music maker for
bateria bands. Compose multi-instrument, multi-section arrangements with
straight *and* triplet subdivisions, hear them immediately as a gapless loop,
and share a whole song as a single URL. No backend, no accounts — everything
lives in your browser and in the link.

Cajudrum is a spiritual successor to [BananaDrum](https://bananadrum.net),
reimplemented from scratch as a React + TypeScript + Vite app on the native
Web Audio API.

---

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
```

Other scripts:

```bash
npm run build    # type-check (tsc -b) + production build to dist/
npm run preview  # serve the production build
npm test         # run the Vitest suite once
npm run test:watch
npm run lint     # ESLint (strict, zero warnings expected)
npm run typecheck
```

> **Sounds must be supplied by you.** The repo ships the manifest and the full
> bateria roster but **no audio files** (see *Adding sounds* below). Until you
> drop samples in, the app runs perfectly — the grid, sharing, saving and
> timing all work — but plays **silently**, showing a ⚠ hint on tracks whose
> sample is missing.

---

## What it does

- **Step/note grid sequencer** — rows are tracks (one instrument each), columns
  are grid steps grouped by beat and bar. Click/tap a cell to toggle a hit.
- **Subdivisions per beat**, freely mixable: straight (1 / 2 / 4) and triplet
  (3 / 6). Essential for samba swing.
- **Sections & arrangement** — a song is an ordered list of sections; add,
  repeat, reorder and remove them.
- **Transport** — Play/Stop, continuous **Loop**, a moving playhead synced to
  the audio clock. **Spacebar** toggles play/stop.
- **Per-track volume & mute**, plus **per-note (per-selection) volume**.
- **Variable tempo map** — insert BPM changes anywhere on the timeline; the
  scheduler integrates across tempo segments (no constant-BPM assumption).
- **Timbre variants** per instrument (e.g. surdo open/muffled) — each note
  stores its stroke.
- **URL sharing** — the whole song compresses into `#s=…` via `lz-string`.
- **Autosave + named saves** in `localStorage` (list / load / rename /
  overwrite / delete).
- **Live editing** — adding notes, changing volume or tempo takes effect during
  playback without a restart.
- Responsive & touch-friendly; keyboard-operable transport; graceful recovery
  from a corrupt save or unreadable link (falls back to the default song with a
  notice).

### Volume model

Two multiplicative layers, both `0..1`:

```
final gain = track.volume × note.volume
```

So a surdo track at `0.5` with a selected run at base volume `0.5` plays those
notes at `0.25`, while the rest stay at `0.5`. Select notes (marquee-drag, or
Shift/Ctrl-click to add) across any tracks, then set one **base volume** for the
whole selection. Covered by tests in `src/domain/volume.test.ts` and
`src/audio/events.test.ts`.

---

## Adding sounds & instruments (no code changes)

Everything is driven by **`public/sounds/packs.json`**. Files live under the
convention:

```
public/sounds/<packId>/<instrumentId>/<timbreId>.<ext>     # .wav or .mp3
```

**Add a new stroke/timbre to an existing instrument** — drop the file and add a
timbre entry:

```jsonc
{
  "id": "surdo1",
  "name": "Surdo 1 (low)",
  "defaultTimbre": "open",
  "timbres": [
    { "id": "open",    "name": "Open",    "file": "sounds/default/surdo1/open.wav" },
    { "id": "muffled", "name": "Muffled", "file": "sounds/default/surdo1/muffled.wav" },
    { "id": "slap",    "name": "Slap",    "file": "sounds/default/surdo1/slap.wav" }  // ← new
  ]
}
```

**Add a whole new instrument** — add an instrument entry to a pack:

```jsonc
{
  "id": "reco-reco",
  "name": "Reco-reco",
  "defaultTimbre": "scrape",
  "timbres": [
    { "id": "scrape", "name": "Scrape", "file": "sounds/default/reco-reco/scrape.wav" }
  ]
}
```

Reload the app; the instrument appears in the **Add instrument…** menu and its
strokes in the note/timbre pickers. A missing file never crashes the app — that
sound is simply silent and its track shows a ⚠ hint.

You can also add whole **packs** (each with its own instruments); a song records
its `packId`.

---

## Architecture

Layered, with a side-effect-free domain core so the timing- and volume-critical
logic is unit-testable in isolation.

```
src/
  domain/       pure data model, serialization + migrations, volume & tempo math
  audio/        playback engine: sample scheduling, look-ahead scheduler, gain routing
  library/      manifest loading + in-memory sample cache
  persistence/  autosave, named saves (localStorage), URL encode/decode
  ui/           React components (grid, transport, gutter, selection, dialogs)
  app/          wiring: store (reducer), engine/manifest/persistence provider
```

- **`domain/`** has no React and no Web Audio. `timing.ts` flattens the
  arrangement into step slots and integrates absolute times across the tempo
  map. `volume.ts` is the `track × note` formula. `serialization.ts` owns the
  versioned schema and the `migrate()` hook.
- **`audio/engine.ts`** is a look-ahead scheduler: a 25 ms timer schedules every
  note event within a 100 ms window against `AudioContext.currentTime`, so
  timing rides the sample clock rather than `setTimeout`. Each note is
  `AudioBufferSourceNode → GainNode → master → destination`, reusing cached
  buffers. Edits recompile and re-sync the cursor live; looping is gapless.
- The **AudioContext is unlocked on the first user gesture**, when the active
  pack's samples are decoded (with a loading state).

### Data model (persisted, versioned)

`Song → Section[] → Track[] → Note`, plus a `tempoChanges` map and a
`timeSignature`. See `src/domain/types.ts`. The persisted `schemaVersion`
travels with every save and share link; `migrate()` upgrades older payloads, so
**old links keep working**.

---

## Tests

Vitest covers the critical logic:

| Area | File |
|------|------|
| Note-volume formula (worked example) | `src/domain/volume.test.ts` |
| Tempo-map position→time across segments; mixed subdivisions | `src/domain/timing.test.ts` |
| Serialization round-trip + migration | `src/domain/serialization.test.ts` |
| Gain baking through the audio compile path | `src/audio/events.test.ts` |
| Reducer: selection volume, subdivision pruning, tempo edits | `src/app/songReducer.test.ts` |
| URL share round-trip | `src/persistence/url.test.ts` |
| App smoke: boot, render, toggle a note | `src/ui/App.test.tsx` |

```bash
npm test
```

---

## Design decisions & defaults

- **Default song**: a 2/4, two-bar samba groove (surdo, caixa, tamborim, agogô,
  chocalho) at 100 BPM, so first Play is instantly musical.
- **Beats are equal width** on screen; a triplet beat shows 3 cells, a straight
  beat 4, within the same beat width — visually honest about time.
- **Tempo edits in the grid** anchor to the current section's *first* occurrence
  in the arrangement. Tempo changes themselves are anchored per arrangement
  occurrence in the data model, so repeated sections keep independent tempi.
- **No audio is fabricated** — you provide the samples. `.wav` and `.mp3` are
  supported.
- **Storage**: autosave under `cajudrum:autosave:v1`; named saves under
  `cajudrum:saves:v1`. Corrupt entries are skipped, never fatal.

## Keyboard & touch

- **Space** — play/stop (ignored while typing in a field).
- Click a cell to toggle a hit; **drag a box** to marquee-select notes;
  **Shift/Ctrl(Cmd)-click** to add/remove from the selection.
- Fully touch-usable; the grid scrolls horizontally on narrow screens.

## Out of scope (by design)

Accounts / cloud sync, real-time collaboration, MIDI, microphone recording, and
audio-file export. The engine keeps a clean seam for offline render later.

## License

Provide your own before publishing. Sample audio you add is yours to license.
