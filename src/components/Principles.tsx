import { useLayoutEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import { principles } from '../data';

/*
  Each rule is printed on its own stock, and each gets a pictogram that says it:
  a price tag, a key, a bar chart, a chat bubble. The pictogram is two halftone
  plates masked by one silhouette; the second plate scrolls into register.
*/
const svg = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'>${body}</svg>`)}")`;

const glyph = {
  tag: svg("<path fill-rule='evenodd' d='M50 3 L89 29 V88 Q89 97 80 97 H20 Q11 97 11 88 V29 Z M50 16 a8 8 0 1 0 0.01 0 Z'/>"),
  key: svg(
    "<path fill-rule='evenodd' d='M27 27 a23 23 0 1 0 0.01 0 Z M27 41 a9 9 0 1 0 0.01 0 Z'/><rect x='47' y='44' width='49' height='12' rx='2'/><rect x='80' y='54' width='9' height='19'/><rect x='64' y='54' width='9' height='13'/>",
  ),
  bars: svg("<rect x='6' y='58' width='17' height='38' rx='2'/><rect x='29' y='30' width='17' height='66' rx='2'/><rect x='52' y='46' width='17' height='50' rx='2'/><rect x='75' y='8' width='17' height='88' rx='2'/>"),
  chat: svg(
    "<path fill-rule='evenodd' d='M20 8 H80 Q94 8 94 22 V58 Q94 72 80 72 H20 Q6 72 6 58 V22 Q6 8 20 8 Z M32 32 a8 8 0 1 0 0.01 0 Z M50 32 a8 8 0 1 0 0.01 0 Z M68 32 a8 8 0 1 0 0.01 0 Z'/><path d='M22 66 L16 94 L46 68 Z'/>",
  ),
};

const sheets = [
  { bg: 'bg-blush', title: 'text-blue', body: 'text-ink', a: '#ff4fa3', b: '#3049e0', glyph: glyph.tag, mark: '#3049e0' },
  { bg: 'bg-pink', title: 'text-ink', body: 'text-ink', a: '#3049e0', b: '#141e70', glyph: glyph.key, mark: '#141e70' },
  { bg: 'bg-violet', title: 'text-paper', body: 'text-paper', a: '#ff4fa3', b: '#3049e0', glyph: glyph.bars, mark: '#ff4fa3', blend: 'normal' },
  { bg: 'bg-[#fbfaf7]', title: 'text-blue', body: 'text-ink', a: '#3049e0', b: '#ff4fa3', glyph: glyph.chat, mark: '#3049e0' },
] as const;

function Plate({ ink, mask, angle, size, className, blend, flat }: { ink: string; mask: string; angle: number; size: number; className: string; blend: string; flat?: boolean }) {
  return (
    <div
      className={`absolute inset-0 ${className}`}
      style={{
        maskImage: mask,
        WebkitMaskImage: mask,
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        mixBlendMode: blend as 'multiply',
      }}
    >
      {/* The screen is rotated inside the mask, the way each riso drum has its own screen angle. */}
      <div
        className="absolute -inset-1/2"
        style={
          flat
            ? { background: ink }
            : { transform: `rotate(${angle}deg)`, backgroundImage: `radial-gradient(${ink} 42%, transparent 45%)`, backgroundSize: `${size}px ${size}px` }
        }
      />
    </div>
  );
}

function RegMark({ color }: { color: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="h-9 w-9" fill="none" stroke={color} strokeWidth="1.6">
      <circle cx="20" cy="20" r="10" />
      <path d="M20 2 V38 M2 20 H38" />
    </svg>
  );
}

export default function Principles() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Phones: a sheet that scales on every scroll frame is re-rasterized every frame, masked and
    // blended pictogram included. There each sheet is rasterized once and only moved by the GPU,
    // and the pictogram prints into register once as it arrives instead of following the scroll.
    const lite = window.matchMedia('(pointer: coarse)').matches;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('.pr-card');
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        if (lite) gsap.set(card, { willChange: 'transform' });
        if (next) {
          // As the next sheet lands, this one sinks back into the pile.
          gsap.to(card, {
            scale: 0.92,
            rotate: i % 2 ? 1.2 : -1.2,
            ease: 'none',
            scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 12%', scrub: true },
          });
        }
        const st = lite
          ? { trigger: card, start: 'top 85%', once: true }
          : { trigger: card, start: 'top bottom', end: 'top 15%', scrub: true };
        const tween = lite ? { duration: 0.9, ease: 'expo.out' } : { ease: 'none' };
        gsap.fromTo(card.querySelector('.pr-shape'), { rotate: -14, scale: 0.8 }, { rotate: 0, scale: 1, ...tween, scrollTrigger: st });
        // The second plate drifts into register as the sheet settles; it stops just short, as real riso does.
        gsap.fromTo(card.querySelector('.pr-plate-b'), { x: -60, y: 40 }, { x: -14, y: 10, ...tween, scrollTrigger: st });
      });
    }, root.current!);
    return () => drop(ctx);
  }, []);

  return (
    <section ref={root} id="principles" aria-labelledby="principles-title" className="relative px-[2.2vw] pt-[clamp(96px,14vh,180px)]">
      <div className="mb-[8vh] grid grid-cols-12 gap-x-6">
        <h2 id="principles-title" className="display col-span-12 text-[clamp(72px,11vw,212px)] text-blue lg:col-span-8">
          How I decide
          <br />
          where AI goes
        </h2>
        <p className="col-span-12 mt-6 max-w-[38ch] self-end text-[clamp(17px,1.25vw,22px)] leading-[1.45] lg:col-span-4 lg:mt-0">
          The part of the job I care about most, and the reason I'm working toward AI leadership: knowing when a model is the answer and when it
          is an expensive habit.
        </p>
      </div>

      <ol className="relative">
        {principles.map((p, i) => {
          const s = sheets[i];
          return (
            // Phones: each sheet lands a little lower than the last, so the pile shows its edges, and the
            // sheet is only as tall as its content, so all of it is on screen for a long read before the
            // next one slides over it. Desktop keeps the tall sheets.
            <li
              key={p.title}
              className={`sticky top-[calc(8svh+var(--i)*14px)] lg:top-[10vh] ${i === principles.length - 1 ? 'pb-[6svh] lg:pb-[8vh]' : 'pb-[48svh] lg:pb-[34vh]'}`}
              style={{ zIndex: i + 1, '--i': i } as CSSProperties}
            >
              <article
                className={`pr-card relative grid origin-top grid-cols-12 gap-x-6 overflow-hidden rounded-[6px] p-[clamp(24px,3vw,56px)] pb-[calc(min(38vw,22svh)+48px)] shadow-[0_-7px_0_0_#ff4fa3] lg:min-h-[78vh] lg:pb-[clamp(24px,3vw,56px)] ${s.bg}`}
              >
                <div
                  aria-hidden="true"
                  className="pr-shape absolute bottom-6 right-6 h-[min(38vw,22svh)] w-[min(38vw,22svh)] lg:bottom-[5%] lg:right-[4%] lg:h-[min(56vh,40vw)] lg:w-[min(56vh,40vw)]"
                >
                  <Plate ink={s.a} mask={s.glyph} angle={0} size={0} flat className="" blend={'blend' in s ? s.blend : 'multiply'} />
                  <Plate ink={s.b} mask={s.glyph} angle={45} size={13} className="pr-plate-b" blend="multiply" />
                </div>
                <div aria-hidden="true" className="absolute bottom-[clamp(20px,2.6vw,44px)] left-[clamp(24px,3vw,56px)] opacity-70">
                  <RegMark color={s.mark} />
                </div>
                <h3 className={`display relative col-span-12 self-start text-[clamp(64px,8.6vw,170px)] lg:col-span-8 ${s.title}`}>{p.title}</h3>
                <p
                  className={`relative col-span-12 mt-8 max-w-[30ch] self-start text-[clamp(19px,1.5vw,27px)] font-medium leading-[1.35] lg:col-span-4 lg:col-start-9 lg:mt-[0.6vw] ${s.body}`}
                >
                  {p.body}
                </p>
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
