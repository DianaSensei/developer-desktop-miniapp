import { useLayoutEffect, useRef } from 'react';

/**
 * Entrance animations for HUD panels via the Web Animations API. A plugin
 * bundle ships no stylesheet (the host's Tailwind sheet never saw these
 * classes), so CSS keyframes are not available; `element.animate` needs none
 * and runs on the compositor.
 */

export type EnterKind = 'pop' | 'rise' | 'drop' | 'slide-left' | 'fade';

const EASE_OUT_BACK = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const EASE_OUT = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function frames(kind: EnterKind, base: string): Keyframe[] {
  const t = (extra: string) => `${base} ${extra}`.trim();
  switch (kind) {
    case 'pop':
      return [{ opacity: 0, transform: t('scale(0.85)') }, { opacity: 1, transform: t('scale(1)') }];
    case 'rise':
      return [{ opacity: 0, transform: t('translateY(12px)') }, { opacity: 1, transform: t('translateY(0)') }];
    case 'drop':
      return [{ opacity: 0, transform: t('translateY(-10px)') }, { opacity: 1, transform: t('translateY(0)') }];
    case 'slide-left':
      return [{ opacity: 0, transform: t('translateX(16px)') }, { opacity: 1, transform: t('translateX(0)') }];
    case 'fade':
      return [{ opacity: 0 }, { opacity: 1 }];
  }
}

/**
 * Plays an entrance animation when the element mounts and whenever `key`
 * changes (e.g. a new toast message). `baseTransform` is the element's own
 * static transform (like `translateX(-50%)` for centring), kept during the
 * animation.
 */
export function useEnter<T extends HTMLElement>(kind: EnterKind, key?: unknown, baseTransform = '', duration = 260) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !el.animate || prefersReducedMotion()) return;
    const anim = el.animate(frames(kind, baseTransform), {
      duration,
      easing: kind === 'pop' ? EASE_OUT_BACK : EASE_OUT,
    });
    return () => anim.cancel();
  }, [kind, key, baseTransform, duration]);
  return ref;
}

/** Quick press feedback for a button that was activated from the keyboard. */
export function pulse(el: Element | null | undefined): void {
  if (!el || !(el as HTMLElement).animate || prefersReducedMotion()) return;
  (el as HTMLElement).animate([{ transform: 'scale(1)' }, { transform: 'scale(0.86)' }, { transform: 'scale(1)' }], {
    duration: 180,
    easing: EASE_OUT,
  });
}
