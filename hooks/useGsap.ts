'use client';

import { useEffect, useRef, type RefObject } from 'react';
import gsap from 'gsap';

/**
 * Stagger-fade children of a container into view.
 * Each direct child fades up with a slight delay.
 */
export function useStaggerFade<T extends HTMLElement>(
  deps: unknown[] = [],
  { stagger = 0.06, duration = 0.45, y = 18 } = {}
): RefObject<T | null> {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || el.children.length === 0) return;

    gsap.fromTo(
      el.children,
      { opacity: 0, y },
      { opacity: 1, y: 0, duration, stagger, ease: 'power2.out' }
    );
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  return ref;
}

/**
 * Fade + scale a single element into view on mount.
 */
export function useFadeIn<T extends HTMLElement>(
  deps: unknown[] = [],
  { duration = 0.5, y = 20, scale = 0.97 } = {}
): RefObject<T | null> {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    gsap.fromTo(
      el,
      { opacity: 0, y, scale },
      { opacity: 1, y: 0, scale: 1, duration, ease: 'power3.out' }
    );
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  return ref;
}

/**
 * Animate a number counting up from 0 to the target value.
 */
export function useCountUp(
  target: number,
  { duration = 0.8, delay = 0 } = {}
): RefObject<HTMLElement | null> {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || target === 0) {
      if (el) el.textContent = String(target);
      return;
    }

    const obj = { val: 0 };
    gsap.to(obj, {
      val: target,
      duration,
      delay,
      ease: 'power2.out',
      onUpdate: () => {
        if (el) el.textContent = String(Math.round(obj.val));
      },
    });
  }, [target, duration, delay]);

  return ref;
}

/**
 * Pulse animation for a badge/icon when a condition changes to true.
 */
export function usePulse<T extends HTMLElement>(trigger: boolean): RefObject<T | null> {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !trigger) return;

    gsap.fromTo(
      el,
      { scale: 0.8, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.7)' }
    );
  }, [trigger]);

  return ref;
}
