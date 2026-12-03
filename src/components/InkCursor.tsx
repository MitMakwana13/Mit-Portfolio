import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { LIFT } from '../lib/motion';
import { play } from '../lib/sound';

/*
  The cursor is printed in two plates, on mouse and trackpad only.
  A small blue dot sits exactly on the pointer; a pink disc follows a beat
  behind, multiplied over it. Standing still, the two are in register and the
  middle overprints violet. Move fast and the pink drum lags out of register.
  Over anything clickable the pink plate swells, and over elements with
  data-cursor it opens into a disc that says what a click will do.
*/
export default function InkCursor() {
  const [enabled] = useState(
    () => window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const disc = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const el = disc.current!;
    const key = dot.current!;
    const text = label.current!;
    const html = document.documentElement;
    html.classList.add('ink-cursor');

    // Sizes in px. Width and height animate (not scale) so the word stays crisp.
    const SIZE = { dot: 16, link: 40, word: 92 };
    gsap.set([el, key], { xPercent: -50, yPercent: -50, opacity: 0 });
    gsap.set(el, { width: SIZE.dot, height: SIZE.dot });
    const qx = gsap.quickTo(el, 'x', { duration: 0.34, ease: 'power3' });
    const qy = gsap.quickTo(el, 'y', { duration: 0.34, ease: 'power3' });
    let shown = false;
    let current: Element | null = null;

    const setState = (target: Element | null) => {
      if (target === current) return;
      current = target;
      // Only things that announce an action tick; plain links stay quiet.
      if (target?.hasAttribute('data-cursor')) play('tick');
      const word = target?.getAttribute('data-cursor') ?? '';
      text.textContent = word;
      const size = word ? SIZE.word : target ? SIZE.link : SIZE.dot;
      gsap.to(el, { width: size, height: size, duration: 0.45, ease: 'expo.out', overwrite: 'auto' });
      gsap.to(text, { opacity: word ? 1 : 0, duration: 0.2, overwrite: 'auto' });
      // A word needs a solid disc to sit on; overprinted on blue it would turn violet and unreadable.
      el.style.mixBlendMode = word ? 'normal' : 'multiply';
      // With a word showing, the blue key dot steps aside so the label stays readable.
      gsap.to(key, { scale: word ? 0 : 1, duration: 0.25, ease: LIFT, overwrite: 'auto' });
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (!shown) {
        shown = true;
        gsap.set(el, { x: e.clientX, y: e.clientY });
        gsap.to([el, key], { opacity: 1, duration: 0.3 });
      }
      gsap.set(key, { x: e.clientX, y: e.clientY });
      qx(e.clientX);
      qy(e.clientY);
    };
    const onOver = (e: PointerEvent) => {
      const t = (e.target as Element).closest('[data-cursor], a, button, [role="button"], label, input, textarea, select');
      setState(t);
    };
    // Pressing is a stamp: the pink plate squashes down hard and lifts back.
    const onDown = () => gsap.to(el, { scale: 0.78, duration: 0.12, ease: 'power4.in' });
    const onUp = () => gsap.to(el, { scale: 1, duration: 0.4, ease: LIFT });
    const onLeave = () => {
      shown = false;
      gsap.to([el, key], { opacity: 0, duration: 0.3 });
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerover', onOver, { passive: true });
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    document.documentElement.addEventListener('pointerleave', onLeave);

    return () => {
      html.classList.remove('ink-cursor');
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerover', onOver);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      gsap.killTweensOf([el, key, text]);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={disc}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[95] flex items-center justify-center rounded-full bg-pink mix-blend-multiply"
      >
        <span ref={label} className="pixel whitespace-nowrap text-[15px] leading-none text-ink opacity-0" />
      </div>
      <div ref={dot} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[96] h-[7px] w-[7px] rounded-full bg-blue mix-blend-multiply" />
    </>
  );
}
