import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';

/*
  Where one colour field meets the next, the ink doesn't stop on a ruled line:
  it breaks up into a halftone, dots shrinking to nothing, the way a solid
  fades out on a real screen. A second, lighter plate in the other ink sits on
  top a few pixels out of register, overprinting violet where it lands on blue,
  and creeps toward register as the seam scrolls past.

  `at="top"` puts the band above the next section (its ink rising into the page
  above); `at="bottom"` hangs it below the previous one (its ink running out).
*/

const H = 150; // band height in px
const CELL = 10; // dot pitch; rows every 5px, staggered, a 45 degree screen

function tile(grow: 'down' | 'up', scale: number) {
  const rows = H / (CELL / 2);
  let dots = '';
  for (let r = 0; r < rows; r++) {
    const t = grow === 'down' ? (r + 0.5) / rows : 1 - (r + 0.5) / rows;
    const rad = (CELL / 2) * Math.sqrt(t) * 1.03 * scale;
    if (rad < 0.25) continue;
    const y = r * (CELL / 2) + CELL / 4;
    const xs = r % 2 ? [0, CELL] : [CELL / 2];
    for (const x of xs) dots += `<circle cx='${x}' cy='${y.toFixed(2)}' r='${rad.toFixed(2)}'/>`;
  }
  return `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='${CELL}' height='${H}'>${dots}</svg>")`;
}

const INK = { blue: '#3049e0', pink: '#ff4fa3' } as const;

export default function Seam({ ink, at = 'top', over }: { ink: 'blue' | 'pink'; at?: 'top' | 'bottom'; over?: 'blue' | 'pink' }) {
  const root = useRef<HTMLDivElement>(null);
  const grow = at === 'top' ? 'down' : 'up';
  const second = over ?? (ink === 'blue' ? 'pink' : 'blue');

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = root.current!;
    const ctx = gsap.context(() => {
      const st = { trigger: el, start: 'top bottom', end: 'top 35%', scrub: 0.6 };
      // The solid ink creeps out ahead of the colour field as the seam comes up the screen.
      // Not on touch screens: animating a clip on a masked layer repaints it every scroll frame.
      if (!window.matchMedia('(pointer: coarse)').matches) gsap.fromTo('.seam-a', { clipPath: at === 'top' ? 'inset(65% 0 0 0)' : 'inset(0 0 65% 0)' }, { clipPath: 'inset(0% 0 0% 0)', ease: 'none', scrollTrigger: st });
      // The second plate starts well out of register and stops just short of it.
      gsap.fromTo('.seam-b', { x: 9, y: at === 'top' ? -6 : 6 }, { x: 1.5, y: at === 'top' ? -1 : 1, ease: 'none', scrollTrigger: st });
    }, el);
    return () => drop(ctx);
  }, [at]);

  const mask = (scale: number) => ({
    WebkitMaskImage: tile(grow, scale),
    maskImage: tile(grow, scale),
    WebkitMaskSize: `${CELL}px ${H}px`,
    maskSize: `${CELL}px ${H}px`,
    WebkitMaskRepeat: 'repeat-x',
    maskRepeat: 'repeat-x',
  });

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none relative z-[5] h-0">
      <div className="absolute inset-x-0 overflow-hidden" style={{ height: H, [at === 'top' ? 'bottom' : 'top']: 0 }}>
        <div className="seam-a absolute inset-0" style={{ background: INK[ink], ...mask(1) }} />
        <div className="seam-b absolute -inset-x-3 inset-y-0 mix-blend-multiply" style={{ background: INK[second], ...mask(0.5) }} />
      </div>
    </div>
  );
}
