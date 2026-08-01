import { useMemo, useRef, useState } from 'react';
import { useApp } from '../app/AppProvider';
import { stepsInBeat } from '../domain';
import type { Track } from '../domain';
import { findInstrument, findPack } from '../library';
import { refKey, type NoteRef } from '../app/noteRef';
import { TrackGutter } from './TrackGutter';
import { Playhead } from './Playhead';
import { TempoLane } from './TempoLane';
import { BeatHeader } from './BeatHeader';
import { useResponsiveWidths } from './useResponsiveWidths';

const DRAG_THRESHOLD = 5;

interface MarqueeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function Sequencer() {
  const { state, dispatch, manifest, preview, ensureUnlocked } = useApp();
  const { song, currentSectionId } = state;
  const section = song.sections.find((s) => s.id === currentSectionId);
  const { beatWidth, gutterWidth } = useResponsiveWidths();
  const gridRef = useRef<HTMLDivElement>(null);
  const [brush, setBrush] = useState<Record<string, string>>({});
  const [marquee, setMarquee] = useState<MarqueeRect | null>(null);
  const drag = useRef<{
    startX: number;
    startY: number;
    ref: string | null;
    shift: boolean;
    mod: boolean;
    moved: boolean;
  } | null>(null);

  const beatsPerBar = song.timeSignature.beatsPerBar;
  const pack = manifest ? findPack(manifest, song.packId) : undefined;

  // Fast lookup of active notes per track for rendering.
  const noteSets = useMemo(() => {
    const map = new Map<string, Set<string>>();
    if (section) {
      for (const t of section.tracks) {
        const set = new Set<string>();
        for (const n of t.notes) set.add(`${n.beat}:${n.step}`);
        map.set(t.id, set);
      }
    }
    return map;
  }, [section]);

  if (!section) return <div className="panel panel-pad">No section selected.</div>;

  const toggleNoteAt = (track: Track, beat: number, step: number) => {
    const wasOn = noteSets.get(track.id)?.has(`${beat}:${step}`);
    const timbreId = brush[track.id];
    dispatch({
      type: 'TOGGLE_NOTE',
      ref: { sectionId: section.id, trackId: track.id, beat, step },
      timbreId,
    });
    if (!wasOn) {
      void ensureUnlocked();
      preview(track.instrumentId, timbreId);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-ref]');
    drag.current = {
      startX: e.clientX,
      startY: e.clientY,
      ref: cell?.dataset.ref ?? null,
      shift: e.shiftKey,
      mod: e.ctrlKey || e.metaKey,
      moved: false,
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    const grid = gridRef.current;
    if (!d || !grid) return;
    const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
    if (dist > DRAG_THRESHOLD) d.moved = true;
    if (!d.moved) return;
    const r = grid.getBoundingClientRect();
    const x = Math.min(d.startX, e.clientX) - r.left;
    const y = Math.min(d.startY, e.clientY) - r.top;
    setMarquee({ x, y, w: Math.abs(e.clientX - d.startX), h: Math.abs(e.clientY - d.startY) });
  };

  const onPointerUp = (e: PointerEvent) => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    const d = drag.current;
    drag.current = null;
    setMarquee(null);
    if (!d) return;

    if (d.moved) {
      // Marquee: select ON cells intersecting the rectangle.
      const rectL = Math.min(d.startX, e.clientX);
      const rectT = Math.min(d.startY, e.clientY);
      const rectR = Math.max(d.startX, e.clientX);
      const rectB = Math.max(d.startY, e.clientY);
      const refs: NoteRef[] = [];
      const grid = gridRef.current;
      if (grid) {
        grid.querySelectorAll<HTMLElement>('[data-ref][data-on="1"]').forEach((el) => {
          const b = el.getBoundingClientRect();
          const hit = b.left < rectR && b.right > rectL && b.top < rectB && b.bottom > rectT;
          if (hit && el.dataset.ref) {
            const [sectionId, trackId, beat, step] = el.dataset.ref.split(':');
            refs.push({ sectionId, trackId, beat: Number(beat), step: Number(step) });
          }
        });
      }
      dispatch({ type: 'SELECT', refs, mode: d.shift || d.mod ? 'add' : 'replace' });
      return;
    }

    // Click (no drag).
    if (!d.ref) {
      if (!(d.shift || d.mod)) dispatch({ type: 'CLEAR_SELECTION' });
      return;
    }
    const [, trackId, beatS, stepS] = d.ref.split(':');
    const track = section.tracks.find((t) => t.id === trackId);
    if (!track) return;
    const beat = Number(beatS);
    const step = Number(stepS);
    const isOn = noteSets.get(track.id)?.has(`${beat}:${step}`);
    if (d.shift || d.mod) {
      if (isOn) {
        dispatch({
          type: 'SELECT',
          refs: [{ sectionId: section.id, trackId, beat, step }],
          mode: 'toggle',
        });
      }
    } else {
      dispatch({ type: 'CLEAR_SELECTION' });
      toggleNoteAt(track, beat, step);
    }
  };

  return (
    <div className="panel">
      <div className="grid-scroll">
        <div
          className="grid"
          ref={gridRef}
          onPointerDown={onPointerDown}
          style={{ ['--beat-w' as string]: `${beatWidth}px` }}
        >
          <Playhead beatWidth={beatWidth} gutterWidth={gutterWidth} currentSectionId={section.id} />

          <BeatHeader section={section} beatsPerBar={beatsPerBar} beatWidth={beatWidth} gutterWidth={gutterWidth} />

          {section.tracks.map((track, i) => {
            const instrument = findInstrument(pack, track.instrumentId);
            const set = noteSets.get(track.id) ?? new Set();
            return (
              <div className="grid-row" key={track.id}>
                <TrackGutter
                  section={section}
                  track={track}
                  index={i}
                  count={section.tracks.length}
                  brushTimbre={brush[track.id] ?? instrument?.defaultTimbre}
                  onBrushChange={(timbreId) => setBrush((b) => ({ ...b, [track.id]: timbreId }))}
                />
                <div className="beats">
                  {section.beatSubdivisions.map((sub, beat) => {
                    const steps = stepsInBeat(sub);
                    const barStart = beat % beatsPerBar === 0;
                    return (
                      <div
                        className={`beat${barStart ? ' bar-start' : ''}`}
                        key={beat}
                        style={{ width: beatWidth, minWidth: beatWidth }}
                      >
                        {Array.from({ length: steps }, (_, step) => {
                          const on = set.has(`${beat}:${step}`);
                          const key = refKey({ sectionId: section.id, trackId: track.id, beat, step });
                          const selected = state.selection.has(key);
                          return (
                            <div
                              key={step}
                              className={`cell${on ? ' on' : ''}${selected ? ' selected' : ''}${step === 0 ? ' beat-strong' : ''}`}
                              data-ref={key}
                              data-on={on ? '1' : '0'}
                              role="button"
                              aria-pressed={on}
                              aria-label={`${instrument?.name ?? track.instrumentId} beat ${beat + 1} step ${step + 1}${on ? ', on' : ''}`}
                            />
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <TempoLane
            section={section}
            beatsPerBar={beatsPerBar}
            beatWidth={beatWidth}
            gutterWidth={gutterWidth}
          />

          {marquee && (
            <div
              className="marquee"
              style={{
                position: 'absolute',
                left: marquee.x,
                top: marquee.y,
                width: marquee.w,
                height: marquee.h,
                border: '1.5px dashed var(--leaf)',
                background: 'rgba(111,174,95,0.15)',
                pointerEvents: 'none',
                zIndex: 7,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
