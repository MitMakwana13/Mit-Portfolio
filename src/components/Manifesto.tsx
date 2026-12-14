import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { drop, leaving } from '../lib/teardown';
import { DROP, FEED, REVEAL } from '../lib/motion';
import { play } from '../lib/sound';

type Piece = string | { img: string; tint: 'blue' | 'pink' };

const text: Piece[] = [
  'I build AI where it pays for itself',
  { img: '/work/chip-99care.webp', tint: 'pink' },
  "and turn it off where it doesn't. Every feature gets a price before it gets code. People keep the final say on anything risky",
  { img: '/work/chip-shivam-caterers.webp', tint: 'blue' },
  'and the numbers I report are the numbers in the database.',
];

// The halftone screen: one dot per 10px cell. At 7.5px the dots overlap the cell corners and the ink goes solid.
const CELL = 10;
const SOLID = 7.5;
// Unprinted lines are never blank: they sit as a light tint, the ghost a plate leaves before it is fully inked.
const TINT = 2;

const screen = (r: number) =>
  r <= 0
    ? 'linear-gradient(transparent, transparent)'
    : r >= SOLID
      ? 'none'
      : `radial-gradient(circle, #000 ${r}px, transparent ${r + 0.6}px)`;

function ink(el: HTMLElement, r: number) {
  const m = screen(r);
  el.style.setProperty('mask-image', m);
  el.style.setProperty('-webkit-mask-image', m);
}

function setScreen(el: HTMLElement, x: number, y: number) {
  // Line every element's screen up on the paragraph's grid, so the dots run continuously across words.
  const pos = `${(((-x % CELL) + CELL) % CELL).toFixed(2)}px ${(((-y % CELL) + CELL) % CELL).toFixed(2)}px`;
  el.style.setProperty('mask-size', `${CELL}px ${CELL}px`);
  el.style.setProperty('-webkit-mask-size', `${CELL}px ${CELL}px`);
  el.style.setProperty('mask-position', pos);
  el.style.setProperty('-webkit-mask-position', pos);
}

const MASK_PROPS = ['mask-image', '-webkit-mask-image', 'mask-size', '-webkit-mask-size', 'mask-position', '-webkit-mask-position'];

export default function Manifesto() {
  const root = useRef<HTMLElement>(null);
  const para = useRef<HTMLParagraphElement>(null);
  const overlay = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const p = para.current!;
    const layer = overlay.current!;
    const scope = root.current!;
    let ctx: gsap.Context | null = null;
    let alive = true;
    // A chip that has landed stays landed, even if the page reflows and the plates are rebuilt.
    const landed = new WeakSet<Element>();

    const clear = () => {
      p.querySelectorAll<HTMLElement>('.mf-word').forEach((el) => MASK_PROPS.forEach((k) => el.style.removeProperty(k)));
      layer.innerHTML = '';
    };

    // Each rendered line is its own pass through the press: the pink plate prints first, slightly off,
    // then the blue dots grow until they merge solid, and pink settles just short of register.
    const build = () => {
      if (!alive) return;
      ctx?.revert();
      clear();
      const base = p.getBoundingClientRect();
      const pieces = Array.from(p.querySelectorAll<HTMLElement>('.mf-piece'));
      const lines: { top: number; bottom: number; left: number; right: number; idx: number[] }[] = [];
      // Every box is measured here, once, before any style changes: reading a box after a write forces
      // the browser to lay the page out again, and doing that per word is what made this slow on phones.
      const rects = new Map<Element, DOMRect>();
      pieces.forEach((el, k) => {
        const r = el.getBoundingClientRect();
        rects.set(el, r);
        const top = r.top - base.top;
        const line = lines.find((l) => Math.abs(l.top - top) < r.height * 0.5);
        if (line) {
          line.left = Math.min(line.left, r.left - base.left);
          line.right = Math.max(line.right, r.right - base.left);
          line.bottom = Math.max(line.bottom, r.bottom - base.top);
          line.idx.push(k);
        } else {
          lines.push({ top, bottom: r.bottom - base.top, left: r.left - base.left, right: r.right - base.left, idx: [k] });
        }
      });

      const em = parseFloat(getComputedStyle(p).fontSize) || 16;
      // Burn the pink plate from the clean paragraph, before any blue screen is laid on it.
      const film = p.cloneNode(true) as HTMLElement;
      film.querySelectorAll('img').forEach((img) => img.remove());

      const plates = lines.map((l) => {
        const words = l.idx.map((k) => pieces[k]).filter((el) => el.classList.contains('mf-word'));
        const chips = l.idx.map((k) => pieces[k]).filter((el) => el.classList.contains('mf-chip'));
        words.forEach((el) => {
          const r = rects.get(el)!;
          setScreen(el, r.left - base.left, r.top - base.top);
          ink(el, TINT);
        });

        // The pink plate: a decorative copy of the paragraph with every word but this line's left blank.
        const pink = film.cloneNode(true) as HTMLElement;
        pink.setAttribute('aria-hidden', 'true');
        pink.querySelectorAll<HTMLElement>('.mf-piece').forEach((el, k) => {
          if (!l.idx.includes(k) || el.classList.contains('mf-chip')) el.style.visibility = 'hidden';
        });
        pink.style.cssText = `position:absolute;left:0;top:0;margin:0;width:${base.width}px;max-width:none;color:var(--color-pink);mix-blend-mode:multiply;`;
        setScreen(pink, 0, 0);
        ink(pink, 0);
        layer.appendChild(pink);

        return { words, chips, pink, dots: { pink: 0, blue: TINT } };
      });

      const drop = (chip: HTMLElement) => {
        if (landed.has(chip)) return;
        landed.add(chip);
        ctx?.add(() => {
          // Dropped onto the sheet: falls fast, stops dead, squashes for one frame, then the tap.
          gsap
            .timeline()
            .fromTo(chip, { y: -20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.35, ease: DROP })
            .set(chip, { scaleY: 0.96, transformOrigin: '50% 100%' })
            .call(() => play('tap'))
            .set(chip, { scaleY: 1 }, '+=0.017');
        });
      };

      ctx = gsap.context(() => {
        pieces.forEach((el) => {
          if (el.classList.contains('mf-chip') && !landed.has(el)) gsap.set(el, { y: -20, autoAlpha: 0 });
        });

        const tl = gsap.timeline({
          scrollTrigger: { trigger: p, start: 'top 80%', end: 'center 55%', scrub: 0.5 },
        });
        plates.forEach((pl, i) => {
          // Off register to start: up and to the left of the blue.
          gsap.set(pl.pink, { x: -0.06 * em, y: 0.04 * em });
          // One line per slot, so only the line on the drum is ever part-printed.
          tl.to(pl.dots, { pink: SOLID, duration: 0.5, ease: FEED, onUpdate: () => ink(pl.pink, pl.dots.pink) }, i);
          tl.to(
            pl.dots,
            { blue: SOLID, duration: 0.7, ease: FEED, onUpdate: () => pl.words.forEach((el) => ink(el, pl.dots.blue)) },
            i + 0.3,
          );
          tl.to(pl.pink, { x: 1, y: 1, duration: 0.6, ease: REVEAL }, i + 0.4);
          pl.chips.forEach((chip) => tl.call(() => drop(chip), undefined, i + 1));
        });
      }, scope);
    };

    let timer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(build, 150);
    });
    document.fonts.ready.then(() => {
      build();
      ro.observe(p);
    });

    return () => {
      window.clearTimeout(timer);
      alive = false;
      ro.disconnect();
      drop(ctx);
      // The words go with the page; only restore them when the section stays.
      if (!leaving()) clear();
    };
  }, []);

  return (
    <section ref={root} aria-label="What I believe" className="relative px-[2.2vw] py-[clamp(110px,18vh,220px)]">
      <div className="relative">
        <p
          ref={para}
          className="max-w-[24ch] text-[clamp(38px,5.4vw,104px)] font-bold leading-[1.02] tracking-[-0.035em] text-blue [font-stretch:85%] [font-variation-settings:'wdth'_85] md:max-w-none"
        >
          {text.map((piece, i) =>
            typeof piece === 'string' ? (
              piece.split(' ').map((w, j) => (
                <span key={`${i}-${j}`} className="mf-piece mf-word inline">
                  {w}{' '}
                </span>
              ))
            ) : (
              <span
                key={i}
                aria-hidden="true"
                className={`mf-piece mf-chip relative mx-[0.12em] inline-block h-[0.78em] w-[1.9em] translate-y-[0.08em] overflow-hidden rounded-full align-baseline ${
                  piece.tint === 'pink' ? 'bg-pink' : 'bg-blue'
                }`}
              >
                <img src={piece.img} alt="" loading="lazy" className="riso-img h-full w-full object-cover object-top mix-blend-multiply" />
              </span>
            ),
          )}
        </p>
        <div ref={overlay} aria-hidden="true" className="pointer-events-none absolute inset-0" />
      </div>
    </section>
  );
}
