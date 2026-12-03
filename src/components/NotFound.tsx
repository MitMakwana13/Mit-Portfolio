import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { DROP, LIFT } from '../lib/motion';
import { play } from '../lib/sound';

/*
  A 404 is a misprint, so it is printed as one: the pink plate has slipped
  way out of register. Grab it (or use the arrow keys) and line it back up
  over the blue. Get it close and it snaps home with a stamp.
*/
const START = { x: 46, y: -30 };
const SNAP = 6;

export default function NotFound() {
  const plate = useRef<HTMLSpanElement>(null);
  const [fixed, setFixed] = useState(false);

  useEffect(() => {
    const el = plate.current!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pos = { ...START };
    gsap.set(el, pos);
    let drag: { x: number; y: number; px: number; py: number } | null = null;
    let done = false;

    const check = () => {
      if (done || Math.hypot(pos.x, pos.y) > SNAP) return;
      done = true;
      pos.x = 0;
      pos.y = 0;
      // In register: the plate drops the last pixels home and the press stamps it.
      gsap.to(el, { x: 0, y: 0, duration: reduce ? 0 : 0.18, ease: DROP, onComplete: () => play('stamp') });
      setFixed(true);
    };
    const move = (x: number, y: number) => {
      pos.x = x;
      pos.y = y;
      gsap.set(el, { x, y });
    };

    const down = (e: PointerEvent) => {
      if (done) return;
      drag = { x: pos.x, y: pos.y, px: e.clientX, py: e.clientY };
      el.setPointerCapture(e.pointerId);
      play('lift');
    };
    const over = (e: PointerEvent) => {
      if (!drag) return;
      move(drag.x + e.clientX - drag.px, drag.y + e.clientY - drag.py);
    };
    const up = () => {
      if (!drag) return;
      drag = null;
      play('tap');
      check();
    };
    const key = (e: KeyboardEvent) => {
      if (done) return;
      const step = e.shiftKey ? 10 : 2;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d) return;
      e.preventDefault();
      move(pos.x + d[0], pos.y + d[1]);
      play('tick');
      check();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', over);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('keydown', key);
    if (!reduce) gsap.from(el, { x: START.x + 120, y: START.y - 40, duration: 0.8, ease: LIFT, delay: 0.5 });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', over);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('keydown', key);
      gsap.killTweensOf(el);
    };
  }, []);

  return (
    <section className="flex min-h-[100svh] flex-col justify-end gap-8 px-[2.2vw] pb-[8vh]">
      <p className="pixel text-[16px] text-blue">404. Nothing was printed at this address.</p>
      {/* The pink plate sits over the heading as a sibling, so the h1's name stays plain "Misprint". */}
      <div className="relative w-fit select-none">
        <h1 className="display text-[clamp(84px,16vw,300px)] text-blue">Misprint</h1>
        <span
          ref={plate}
          tabIndex={fixed ? -1 : 0}
          role="slider"
          aria-label="Pink plate. Move it back into register over the blue."
          aria-valuetext={fixed ? 'In register' : 'Out of register'}
          data-cursor={fixed ? undefined : 'Drag'}
          className={`display absolute inset-0 text-[clamp(84px,16vw,300px)] text-pink mix-blend-multiply ${fixed ? '' : 'cursor-grab touch-none active:cursor-grabbing'}`}
          aria-hidden={fixed ? 'true' : undefined}
        >
          Misprint
        </span>
      </div>
      <p className="max-w-[40ch] text-[clamp(18px,1.4vw,22px)] font-semibold leading-snug text-ink" aria-live="polite">
        {fixed ? (
          'In register. Now it’s a print. The page you wanted still isn’t here, though.'
        ) : (
          <>
            The pink plate slipped. <span className="pointer-coarse:hidden">Drag it back over the blue, or use the arrow keys.</span>
            <span className="hidden pointer-coarse:inline">Drag it back over the blue with your finger.</span>
          </>
        )}
      </p>
      <a
        href="/"
        className="plate inline-flex h-12 w-fit items-center rounded-full bg-blue px-6 text-[17px] font-semibold text-paper transition-colors duration-300 hover:bg-pink hover:text-ink"
      >
        Back to the front page
      </a>
    </section>
  );
}
