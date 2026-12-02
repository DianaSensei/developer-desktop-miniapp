/**
 * The small animations of a conversation: the resident's words appear letter by letter (a click shows them at once),
 * each message pops in, the answers fade in one after another, and the portrait bobs while the resident speaks.
 * Off for people who ask their system to reduce motion, and in tests.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';

export const animationsOn = (): boolean => {
  if ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITEST) return false;
  try {
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  } catch {
    return true;
  }
};

/** Letters per second of the resident's speech. */
export const TYPE_SPEED = 55;

export function TalkStyles() {
  return (
    <style>{`
      @keyframes vrpg-pop { from { opacity: 0; transform: translateY(4px) scale(.97); } to { opacity: 1; transform: none; } }
      @keyframes vrpg-fade { from { opacity: 0; transform: translateX(-4px); } to { opacity: 1; transform: none; } }
      @keyframes vrpg-talk { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
      @media (prefers-reduced-motion: reduce) { .vrpg-anim { animation: none !important; } }
    `}</style>
  );
}

export const popIn: CSSProperties = { animation: 'vrpg-pop .18s ease-out both' };
/** Style of the n-th answer in a list: they appear one after another. */
export const fadeIn = (n: number): CSSProperties => ({ animation: `vrpg-fade .22s ease-out ${n * 70}ms both` });
export const talking: CSSProperties = { animation: 'vrpg-talk .32s ease-in-out infinite' };

/** Text that types itself. `onDone` fires once all of it is shown (at once when `animate` is off). */
export function Typed({ text, animate, onDone }: { text: string; animate: boolean; onDone?(): void }) {
  const [n, setN] = useState(animate ? 0 : text.length);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!animate) {
      setN(text.length);
      done.current?.();
      return;
    }
    setN(0);
    const t0 = performance.now();
    const id = setInterval(() => {
      const k = Math.min(text.length, Math.floor(((performance.now() - t0) / 1000) * TYPE_SPEED));
      setN(k);
      if (k >= text.length) {
        clearInterval(id);
        done.current?.();
      }
    }, 30);
    return () => clearInterval(id);
  }, [text, animate]);
  // Click anywhere on the text to finish it.
  return (
    <span onClick={() => (setN(text.length), done.current?.())} style={{ cursor: n < text.length ? 'pointer' : undefined }}>
      {text.slice(0, n)}
      <span style={{ visibility: 'hidden' }}>{text.slice(n)}</span>
    </span>
  );
}
