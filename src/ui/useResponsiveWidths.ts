import { useEffect, useState } from 'react';

export interface GridWidths {
  beatWidth: number;
  gutterWidth: number;
}

/** Grid geometry constants, shrunk on narrow screens. Kept in JS so the
 *  playhead maths and the CSS layout agree exactly. */
export function useResponsiveWidths(): GridWidths {
  const compute = (): GridWidths =>
    typeof window !== 'undefined' && window.innerWidth <= 640
      ? { beatWidth: 104, gutterWidth: 148 }
      : { beatWidth: 128, gutterWidth: 190 };

  const [w, setW] = useState<GridWidths>(compute);
  useEffect(() => {
    const onResize = () => setW(compute());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return w;
}
