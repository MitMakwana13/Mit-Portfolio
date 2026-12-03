import { useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { markIntroDone } from '../lib/intro';

/*
  A registration check before the page prints.
  A blue and a pink registration mark start out of register and pull into
  alignment while a pixel readout counts the offset down to zero. Then the
  two plates pass over the paper, overprinting violet where they cross,
  and the page is printed underneath. Once per visit.
*/

const SEEN = 'mm:printed';

function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r="27" fill="none" stroke="currentColor" strokeWidth="4.5" />
      <circle cx="50" cy="50" r="11" fill="currentColor" />
      <path d="M50 4v92M4 50h92" stroke="currentColor" strokeWidth="4.5" />
    </svg>
  );
}

const trims = [
  { k: 'left-[5vw] top-[7vh]', o: 'border-l-2 border-t-2 border-blue origin-top-left' },
  { k: 'right-[5vw] top-[7vh]', o: 'border-r-2 border-t-2 border-blue origin-top-right' },
  { k: 'left-[5vw] bottom-[7vh]', o: 'border-l-2 border-b-2 border-blue origin-bottom-left' },
  { k: 'right-[5vw] bottom-[7vh]', o: 'border-r-2 border-b-2 border-blue origin-bottom-right' },
];

function shouldSkip() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  try {
    return sessionStorage.getItem(SEEN) === '1';
  } catch {
    return false;
  }
}

export default function Loader() {
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(shouldSkip);

  useLayoutEffect(() => {
    if (gone) {
      markIntroDone();
      return;
    }
    let cancelled = false;
    const html = document.documentElement;
    html.classList.add('is-loading');
    const readout = root.current!.querySelector<HTMLElement>('.ld-readout')!;
    const off = { mm: 2.4 };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.inOut' } });
      tl.fromTo('.ld-blue', { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.55, ease: 'back.out(1.8)' }, 0)
        .fromTo('.ld-pink', { x: '-16%', y: '11%', rotate: -14 }, { x: 0, y: 0, rotate: 0, duration: 0.95 }, 0.05)
        .fromTo('.ld-pink', { opacity: 0 }, { opacity: 1, duration: 0.15, ease: 'none' }, 0.05)
        .fromTo('.ld-trim', { scale: 0 }, { scale: 1, duration: 0.6, ease: 'expo.out', stagger: 0.05 }, 0)
        .fromTo('.ld-swatch', { scaleY: 0 }, { scaleY: 1, duration: 0.5, ease: 'expo.out', stagger: 0.06 }, 0.15)
        .fromTo('.ld-text', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 0.1)
        .to(off, {
          mm: 0,
          duration: 0.9,
          onUpdate: () => {
            readout.textContent = `Off register ${off.mm.toFixed(2)} mm`;
          },
        }, 0.05)
        .add(() => {
          readout.textContent = 'In register';
        })
        .to('.ld-stage', { scale: 0.94, opacity: 0, duration: 0.3, ease: 'power2.in' }, 1.1)
        // The two plates pass over the paper, overprinting violet where they cross.
        .fromTo('.ld-plate-blue', { yPercent: 100 }, { yPercent: 0, duration: 0.55 }, 1.12)
        .fromTo('.ld-plate-pink', { yPercent: 100 }, { yPercent: 0, duration: 0.55 }, 1.2)
        .set('.ld-paper', { opacity: 0 }, 1.76)
        .add(() => markIntroDone(), 1.76)
        .to('.ld-plate-blue', { yPercent: -100, duration: 0.65 }, 1.78)
        .to('.ld-plate-pink', { yPercent: -100, duration: 0.65 }, 1.87)
        .add(() => {
          html.classList.remove('is-loading');
          try {
            sessionStorage.setItem(SEEN, '1');
          } catch {
            /* private mode: the loader simply shows again next time */
          }
          setGone(true);
        });

      // Start once the faces are in, so nothing reflows under the reveal.
      Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(() => {
        if (!cancelled) tl.play();
      });
    }, root.current!);

    return () => {
      cancelled = true;
      ctx.revert();
      html.classList.remove('is-loading');
    };
  }, [gone]);

  if (gone) return null;

  return (
    <div ref={root} className="fixed inset-0 z-[90] overflow-hidden" aria-hidden="true">
      <div className="ld-paper absolute inset-0 bg-paper">
        <div className="ld-stage absolute inset-0">
          {/* Trim marks: the corners of the sheet. */}
          {trims.map((t) => (
            <span key={t.k} className={`ld-trim absolute h-[5vmin] w-[5vmin] ${t.k} ${t.o}`} />
          ))}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[4vh]">
            <div className="relative h-[clamp(120px,22vmin,240px)] w-[clamp(120px,22vmin,240px)]">
              <Mark className="ld-blue absolute inset-0 text-blue opacity-0" />
              <Mark className="ld-pink absolute inset-0 text-pink opacity-0 mix-blend-multiply" />
            </div>
            <p className="ld-text ld-readout pixel text-[15px] text-blue opacity-0">Off register 2.40 mm</p>
          </div>
          {/* Colour bar: each drum on its own, then the two overprinted. */}
          <div className="absolute bottom-[8vh] left-1/2 flex -translate-x-1/2 items-end gap-0">
            <span className="ld-swatch block h-6 w-10 origin-bottom bg-blue" />
            <span className="ld-swatch block h-6 w-10 origin-bottom bg-blue/60" />
            <span className="ld-swatch block h-6 w-10 origin-bottom bg-blue/25" />
            <span className="relative block h-6 w-[60px]">
              <span className="ld-swatch absolute inset-y-0 left-0 w-10 origin-bottom bg-blue" />
              <span className="ld-swatch absolute inset-y-0 right-0 w-10 origin-bottom bg-pink mix-blend-multiply" />
            </span>
            <span className="ld-swatch block h-6 w-10 origin-bottom bg-pink/25" />
            <span className="ld-swatch block h-6 w-10 origin-bottom bg-pink/60" />
            <span className="ld-swatch block h-6 w-10 origin-bottom bg-pink" />
          </div>
        </div>
      </div>
      <div className="ld-plate-blue absolute inset-0 bg-blue" />
      <div className="ld-plate-pink absolute inset-0 bg-pink mix-blend-multiply" />
    </div>
  );
}
