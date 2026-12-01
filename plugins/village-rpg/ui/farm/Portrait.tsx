import { useEffect, useRef } from 'react';
import { portraitSprite, type Mood } from '../game/portrait';

/** A resident's pixel-art bust, drawn once per look and scaled up with hard edges. */
export function Portrait({ id, mood = 'normal', scale = 2 }: { id: string; mood?: Mood; scale?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const src = portraitSprite(id, mood, scale);
    cv.width = src.width;
    cv.height = src.height;
    const g = cv.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(src, 0, 0);
  }, [id, mood, scale]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`Chân dung ${id}`}
      style={{ width: 72 * scale, height: 84 * scale, flex: 'none', imageRendering: 'pixelated', background: 'radial-gradient(circle at 50% 35%, #3a2f1c, #1a1510)', border: 'none', borderRadius: 8, display: 'block' }}
    />
  );
}
