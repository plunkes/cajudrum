import { useEffect, useRef } from 'react';
import { useApp } from '../app/AppProvider';

/**
 * The moving position indicator. Driven by requestAnimationFrame reading the
 * engine directly — it never triggers a React re-render of the grid. Position
 * is written to a CSS transform. Only shown while the section it belongs to is
 * the one currently playing.
 */
export function Playhead({
  beatWidth,
  gutterWidth,
  currentSectionId,
}: {
  beatWidth: number;
  gutterWidth: number;
  currentSectionId: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { engine, state } = useApp();
  const songRef = useRef(state.song);
  songRef.current = state.song;

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = ref.current;
      if (el) {
        const ph = engine.getPlayhead();
        const song = songRef.current;
        const playingSectionId = song.arrangement[ph.arrangementIndex];
        if (ph.playing && ph.slotIndex >= 0 && playingSectionId === currentSectionId) {
          const within =
            ph.slotDuration > 0
              ? (ph.positionTime - ph.slotTime) / ph.slotDuration
              : 0;
          const beatFrac = ph.beatInSection + (ph.step + Math.min(1, Math.max(0, within))) / ph.count;
          const x = gutterWidth + beatFrac * beatWidth;
          el.style.transform = `translateX(${x}px)`;
          el.classList.add('visible');
        } else {
          el.classList.remove('visible');
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, beatWidth, gutterWidth, currentSectionId]);

  return <div className="playhead" ref={ref} aria-hidden="true" />;
}
