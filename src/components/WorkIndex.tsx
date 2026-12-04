import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { risoClass, work, type Work } from '../data';
import { pageReveal } from '../lib/intro';
import { FEED, LIFT } from '../lib/motion';
import { play } from '../lib/sound';

gsap.registerPlugin(ScrollTrigger);

function TypeCard({ item, plate = false }: { item: Work; plate?: boolean }) {
  // For work without a screenshot: a printed title card instead of a fake image.
  // The plate version is the same card as the pink drum sees it: only the pink parts, on bare paper.
  return (
    <div className={`relative flex h-full w-full flex-col justify-between overflow-hidden p-6 ${plate ? 'bg-paper text-pink' : 'bg-pink text-ink'}`}>
      <div
        aria-hidden="true"
        className={`absolute -right-16 -top-16 h-72 w-72 rounded-full ${plate ? '' : 'mix-blend-multiply'}`}
        style={{ backgroundImage: `radial-gradient(${plate ? '#ff4fa3' : '#3049e0'} 34%, transparent 36%)`, backgroundSize: '12px 12px' }}
      />
      <p className="pixel relative text-[15px]">{item.kind}</p>
      <p className={`display relative text-[64px] ${plate ? '' : 'text-blue mix-blend-multiply'}`}>{item.name}</p>
    </div>
  );
}

// Size of the floating print (matches its classes) and how close it may come to the window edge.
const W = 480;
const H = 300;
const GAP = 28;
const EDGE = 16;
// Where the pink plate lands, and where the blue plate stops: about 1.5px short of register.
const PINK = { x: 8, y: 6 };
const BLUE = { x: 6.5, y: 4.5 };

// A finger, or a screen too narrow for a floating print: each row carries its own print instead.
// Same queries as the hoverful / hoverless variants in index.css.
const HOVERLESS = '(max-width: 63.999rem), (hover: none)';

/*
  The print that sits in a row on phones. The same two plates as the floating one:
  pink drum underneath, blue multiplied over it and stopped about 1.5px short of
  register. Left alone it is the finished print; the reprint pull runs when the
  row scrolls in. The plates run past the top-left edge so moving them never
  shows bare paper.
*/
// Each plate comes pre-printed at phone size (public/work/phone): the same pixels the live
// filters make, without a phone re-running an SVG filter and a blend on every tile it paints
// while the list flies past. Desktop's floating print keeps the live filters.
const baked = (src: string, plate: 'pink' | 'blue') => src.replace(/^\/work\/(.+)\.\w+$/, `/work/phone/$1-${plate}.webp`);

function InlinePrint({ item }: { item: Work }) {
  return (
    <span data-print="" className="plate relative isolate col-span-12 mt-5 block aspect-[16/10] overflow-hidden rounded-[4px] bg-paper hoverful:hidden">
      <span data-plate="pink" className="absolute -left-3 -top-3 bottom-0 right-0 isolate block translate-x-[8px] translate-y-[6px] bg-paper">
        {item.image ? (
          <img src={baked(item.image, 'pink')} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
        ) : (
          <TypeCard item={item} plate />
        )}
      </span>
      <span data-plate="blue" className="absolute -left-3 -top-3 bottom-0 right-0 block translate-x-[6.5px] translate-y-[4.5px] mix-blend-multiply">
        {item.image ? (
          <img src={baked(item.image, 'blue')} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
        ) : (
          <TypeCard item={item} />
        )}
      </span>
    </span>
  );
}

type Mover = { x: gsap.QuickToFunc; y: gsap.QuickToFunc; r: gsap.QuickToFunc };

// Keep the print on the sheet: beside the cursor, flipped to its left near the right edge, never past the window.
const fitX = (clientX: number) => {
  const vw = window.innerWidth;
  const x = clientX + GAP + W + EDGE > vw ? clientX - GAP - W : clientX + GAP;
  return gsap.utils.clamp(EDGE, Math.max(EDGE, vw - W - EDGE), x);
};
const fitY = (y: number) => gsap.utils.clamp(EDGE, Math.max(EDGE, window.innerHeight - H - EDGE), y);

export default function WorkIndex() {
  const [active, setActive] = useState<number | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const pinkPlate = useRef<HTMLDivElement>(null);
  const bluePlate = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const ctxRef = useRef<gsap.Context | null>(null);
  const pull = useRef<gsap.core.Timeline | null>(null);
  // The floating prints are only needed once the list is near; fetch them then, not on first paint.
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = section.current;
    if (!el || near) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '150% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  const moveRef = useRef<Mover | null>(null);

  useEffect(() => {
    const el = preview.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      moveRef.current = {
        x: gsap.quickTo(el, 'x', { duration: 0.5, ease: LIFT }),
        y: gsap.quickTo(el, 'y', { duration: 0.5, ease: LIFT }),
        r: gsap.quickTo(el, 'rotation', { duration: 0.8, ease: LIFT }),
      };
    }, section);
    ctxRef.current = ctx;
    return () => {
      drop(ctx);
      ctxRef.current = null;
      moveRef.current = null;
    };
  }, []);

  // Phones: no cursor to follow, so each row's own print is pulled as it scrolls in. Once.
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const mm = gsap.matchMedia();
    mm.add({ hoverless: HOVERLESS, reduce: '(prefers-reduced-motion: reduce)' }, (c) => {
      // Reduced motion, or a mouse on a wide screen: the finished print stays as printed.
      if (!c.conditions?.hoverless || c.conditions.reduce) return;
      root.querySelectorAll<HTMLElement>('[data-print]').forEach((sheet) => {
        const pinkEl = sheet.querySelector('[data-plate="pink"]');
        const blueEl = sheet.querySelector('[data-plate="blue"]');
        if (!pinkEl || !blueEl) return;
        // A blank sheet waits on the table, its shadow plate already under it.
        gsap.set([pinkEl, blueEl], { autoAlpha: 0 });
        const pullTl = gsap
          .timeline({ paused: true })
          // Pink down first, then blue 90ms later, slid almost into register. GSAP folds the CSS
          // `translate` offset into its own x/y and clears it, so the tween lands on the absolute
          // BLUE offset (the same 1.5px short of pink that the CSS classes show at rest).
          .to(pinkEl, { autoAlpha: 1, duration: 0.12, ease: FEED }, 0)
          .set(blueEl, { autoAlpha: 1 }, 0.09)
          .fromTo(blueEl, { x: 0, y: 0 }, { x: BLUE.x, y: BLUE.y, duration: 0.45, ease: LIFT, immediateRender: false }, 0.09)
          .fromTo(sheet, { '--plate-x': '9px', '--plate-y': '8px' }, { '--plate-x': '4px', '--plate-y': '4px', duration: 0.45, ease: LIFT, immediateRender: false }, 0.09);
        ScrollTrigger.create({
          trigger: sheet,
          start: 'top 88%',
          once: true,
          // Behind a page change's plates, wait until the page is showing.
          onEnter: () => {
            void pageReveal().then(() => pullTl.play());
          },
        });
      });
    });
    return () => drop(mm);
  }, []);

  // Every project change is a new pull: the pink drum prints first, the blue plate lands a beat later.
  useEffect(() => {
    const ctx = ctxRef.current;
    const pinkEl = pinkPlate.current;
    const blueEl = bluePlate.current;
    const cardEl = card.current;
    if (active === null || !ctx || !pinkEl || !blueEl || !cardEl) return;
    ctx.add(() => {
      pull.current?.kill();
      const pinks = Array.from(pinkEl.children);
      const blues = Array.from(blueEl.children);
      // Only one sheet per plate is ever inked.
      const ink = (sheets: Element[]) => {
        gsap.set(sheets, { autoAlpha: 0 });
        gsap.set(sheets[active], { autoAlpha: 1 });
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // Still: the finished print, both plates in register, no wobble.
        ink(pinks);
        ink(blues);
        gsap.set([pinkEl, blueEl], { x: 0, y: 0, opacity: 1 });
        gsap.set(cardEl, { '--plate-x': '4px', '--plate-y': '4px' });
        return;
      }
      ink(pinks);
      pull.current = gsap
        .timeline()
        // Pink goes down first, out of register, and the ink comes up.
        .fromTo(pinkEl, { x: PINK.x, y: PINK.y, opacity: 0 }, { opacity: 1, duration: 0.12, ease: FEED }, 0)
        // Blue follows 90ms later and is pulled almost, but not quite, into register.
        .call(() => ink(blues), [], 0.09)
        .fromTo(blueEl, { x: 0, y: 0 }, { x: BLUE.x, y: BLUE.y, duration: 0.45, ease: LIFT, immediateRender: false }, 0.09)
        // The sheet lifts off its shadow plate and settles back.
        .fromTo(cardEl, { '--plate-x': '9px', '--plate-y': '8px' }, { '--plate-x': '4px', '--plate-y': '4px', duration: 0.45, ease: LIFT }, 0.09);
    });
  }, [active]);

  // Snap (start and end at the same spot) when the print first appears; glide when it is already up.
  const place = (x: number, y: number, jump: boolean) => {
    const m = moveRef.current;
    if (!m) return;
    if (jump) {
      m.x(x, x);
      m.y(y, y);
      m.r(0, 0);
    } else {
      m.x(x);
      m.y(y);
      m.r(0);
    }
  };

  const choose = (i: number) => {
    if (i !== active) play('tick');
    setActive(i);
  };

  const lastX = useRef(0);
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !moveRef.current) return;
    const dx = e.clientX - lastX.current;
    lastX.current = e.clientX;
    moveRef.current.x(fitX(e.clientX));
    moveRef.current.y(fitY(e.clientY - 150));
    moveRef.current.r(gsap.utils.clamp(-10, 10, dx * 0.6));
  };

  const shown = active !== null ? work[active] : null;
  // The three written-up projects lead; client sites and smaller builds follow in a lighter list.
  const featured = work.filter((w) => w.slug);
  const rest = work.filter((w) => !w.slug);

  return (
    <section ref={section} id="work" aria-labelledby="work-title" className="relative bg-blue text-paper" onPointerMove={onMove}>
      <div className="grid grid-cols-12 gap-x-6 px-[2.2vw] pb-12 pt-[clamp(96px,14vh,180px)]">
        <h2 id="work-title" className="display col-span-12 text-[clamp(88px,15vw,290px)] lg:col-span-7">
          Work
        </h2>
        <p className="col-span-12 mt-6 max-w-[40ch] self-end text-[clamp(17px,1.25vw,22px)] leading-[1.45] lg:col-span-4 lg:col-start-9 lg:mt-0">
          An operations platform a business runs on, seven client websites, two team builds and a community platform. Each one starts from how
          that business actually gets its customers.
        </p>
      </div>

      <div ref={list} onPointerLeave={() => setActive(null)}>
        {[
          { label: 'Case studies', items: featured, big: true },
          { label: 'Client websites and other builds', items: rest, big: false },
        ].map((group) => (
          <div key={group.label} className={group.big ? '' : 'mt-[clamp(56px,9vh,110px)]'}>
            <h3 className="pixel px-[2.2vw] pb-3 text-[15px] text-blush">{group.label}</h3>
            <ul className="border-t-2 border-paper/25">
              {group.items.map((item) => {
                const i = work.indexOf(item);
                return (
                  <li key={item.name} className="border-b-2 border-paper/25">
                    <a
                      href={item.href}
                      {...(item.slug ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                      data-cursor={item.slug ? 'Read' : 'Visit'}
                      onPointerEnter={(e) => {
                        if (e.pointerType !== 'mouse') return;
                        if (active === null) {
                          place(fitX(e.clientX), fitY(e.clientY - 150), true);
                          lastX.current = e.clientX;
                        }
                        choose(i);
                      }}
                      onFocus={(e) => {
                        // Keyboard: lay the print in the right column, centred on the row, before inking it.
                        // A mouse has already chosen the row on enter; a tap that focuses the link should not tick.
                        if (!e.currentTarget.matches(':focus-visible')) return;
                        const row = e.currentTarget.getBoundingClientRect();
                        const vw = window.innerWidth;
                        const x = gsap.utils.clamp(EDGE, Math.max(EDGE, vw - W - EDGE), vw - vw * 0.022 - W);
                        place(x, fitY(row.top + row.height / 2 - H / 2), active === null);
                        choose(i);
                      }}
                      onBlur={(e) => {
                        // Tabbing to the next row keeps the print up and moves it; leaving the list takes it away.
                        if (!list.current?.contains(e.relatedTarget as Node | null)) setActive(null);
                      }}
                      className={`group relative grid grid-cols-12 items-baseline gap-x-6 px-[2.2vw] [-webkit-tap-highlight-color:transparent] ${
                        group.big ? 'py-6 lg:py-[clamp(28px,4.2vh,48px)]' : 'py-4 lg:py-[18px]'
                      }`}
                    >
                      {/*
                        A pink slab overprinted on the blue: the violet is earned, not filled. It rolls in from the left
                        on hover and keyboard focus, and snaps down under a finger as the tap's press.
                      */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 origin-right scale-x-0 bg-pink mix-blend-multiply transition-transform duration-300 ease-[cubic-bezier(0.215,0.61,0.355,1)] group-hover:origin-left group-hover:scale-x-100 group-hover:duration-[450ms] group-focus-visible:origin-left group-focus-visible:scale-x-100 group-focus-visible:duration-[450ms] group-active:origin-left group-active:scale-x-100 group-active:duration-150 motion-reduce:transition-none"
                      />
                      <span
                        data-flip-title={item.slug ? '' : undefined}
                        className={`display relative col-span-12 transition-[color,transform] duration-500 ease-print group-hover:translate-x-2 group-hover:text-pink group-focus-visible:translate-x-2 group-focus-visible:text-pink group-active:translate-x-2 group-active:text-pink motion-reduce:transition-none lg:col-span-7 ${
                          group.big ? 'text-[clamp(64px,8.6vw,164px)]' : 'text-[clamp(38px,3.8vw,72px)]'
                        }`}
                      >
                        {item.name}
                      </span>
                      <span className="relative col-span-12 mt-2 flex flex-col text-[16px] leading-snug lg:col-span-2 lg:mt-0">
                        <span className="font-semibold">{item.kind}</span>
                        <span className="text-paper/90 transition-colors duration-300 group-hover:text-paper group-focus-visible:text-paper">{item.field}</span>
                        {item.team && <span className="pixel mt-1 text-blush">Team project</span>}
                      </span>
                      <span className="relative col-span-12 mt-2 flex flex-col gap-2 text-[16px] leading-snug text-paper/85 transition-colors duration-300 group-hover:text-paper group-focus-visible:text-paper lg:col-span-3 lg:mt-0">
                        <span>{item.note}</span>
                        <span className="pixel text-paper underline decoration-pink decoration-2 underline-offset-4">{item.linkLabel}</span>
                      </span>
                      <InlinePrint item={item} />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="h-[clamp(64px,10vh,120px)]" />

      {/* Floating print that follows the cursor: a mouse on a wide screen only. */}
      <div
        ref={preview}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-40 hidden h-[300px] w-[480px] hoverful:block"
      >
        {/* Depth from a hard second plate behind the sheet, not a blurred shadow. */}
        <div
          ref={card}
          className={`plate relative isolate h-full w-full overflow-hidden rounded-[4px] bg-paper transition-[transform,opacity] duration-500 ease-print ${
            shown ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
          }`}
        >
          {/*
            Two plates, printed one over the other. The layers run past the top-left edge
            so the sheet never shows bare paper while a plate is out of register.
          */}
          <div ref={pinkPlate} className="absolute -left-3 -top-3 bottom-0 right-0">
            {work.map((item) => (
              <div key={item.name} className="invisible absolute inset-0 isolate bg-paper">
                {item.image ? (
                  <>
                    {/* The pink drum only: the photo in greys, with pink screened over it so dark prints pink and light stays paper. */}
                    {near && (
                      <img
                        src={item.image}
                        alt=""
                        decoding="async"
                        className={`h-full w-full object-cover object-top grayscale contrast-150 brightness-110 ${item.dark ? 'invert' : ''}`}
                      />
                    )}
                    <div className="absolute inset-0 bg-pink mix-blend-screen" />
                  </>
                ) : (
                  <TypeCard item={item} plate />
                )}
              </div>
            ))}
          </div>
          <div ref={bluePlate} className="absolute -left-3 -top-3 bottom-0 right-0 mix-blend-multiply">
            {work.map((item) => (
              <div key={item.name} className="invisible absolute inset-0">
                {item.image ? (
                  near && <img src={item.image} alt="" decoding="async" className={`${risoClass(item)} h-full w-full object-cover object-top`} />
                ) : (
                  <TypeCard item={item} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
