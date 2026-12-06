import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { play } from '../lib/sound';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DROP, FEED, LIFT } from '../lib/motion';
import { buzz, holdToPick, SNAP } from '../lib/haptics';
import { EMAIL, GITHUB, LINKEDIN, RESUME } from '../data';

type Sticker = {
  label: string;
  // What the face says. Most say their label; some set it in two voices.
  body?: ReactNode;
  cut: keyof typeof CUT;
  face: string;
  plate: 'pink' | 'blue';
  x: number;
  y: number;
  r: number;
};

// A seal with a scalloped rim: forty points round the circle, alternately on the rim and just inside it.
const SEAL = `polygon(${Array.from({ length: 40 }, (_, i) => {
  const a = (i / 40) * 2 * Math.PI;
  const r = i % 2 ? 45.5 : 50;
  return `${(50 + r * Math.cos(a)).toFixed(2)}% ${(50 + r * Math.sin(a)).toFixed(2)}%`;
}).join(',')})`;

// Every sticker is cut to its own shape. The paper edge and the plate follow the cut (see .diecut).
const CUT = {
  ticket: 'cut-ticket rounded-[5px] px-7 py-2 sm:px-10 sm:py-3',
  dogear: 'cut-dogear px-4 py-3 pr-7 sm:px-6 sm:py-4 sm:pr-9',
  bubble: 'cut-bubble rounded-[22px] px-5 py-3 sm:px-7 sm:py-4',
  card: 'rounded-[2px] px-4 py-3 sm:px-6 sm:py-4',
  seal: 'flex h-[104px] w-[104px] items-center justify-center text-center sm:h-40 sm:w-40',
  pinked: 'cut-pinked px-5 py-4 sm:px-7 sm:py-6',
};

// The two voices on the stickers: the condensed display cut, and the text face at full width.
const SAYS = 'display text-[23px] leading-[0.9] sm:text-[clamp(30px,2.5vw,44px)]';
const TEXT = 'text-[15px] font-bold tracking-[-0.01em] sm:text-[clamp(18px,1.45vw,25px)]';

// This section is printed on pink, so a pink plate is a second pass of the same ink:
// pink over pink reads denser (#ff4fa3 multiplied by itself), not a new colour.
const PINK_TWICE = '#ff1868';

// Starting spots are fractions of the playground. They scatter like cards thrown on a desk.
// Dark stickers get a pink plate and light ones a blue plate, so the misregistration always shows.
const STICKERS: Sticker[] = [
  { label: 'AI agents', cut: 'ticket', face: `bg-blue text-paper ${SAYS}`, plate: 'pink', x: 0.56, y: 0.1, r: -8 },
  {
    label: 'RAG with sources',
    // The footnote mark is the point: an answer that says where it came from.
    body: <>RAG with sources<sup className="pixel ml-1 text-[0.62em] text-pink">[1]</sup></>,
    cut: 'dogear', face: `bg-paper text-blue ${TEXT}`, plate: 'blue', x: 0.75, y: 0.28, r: 5,
  },
  { label: 'WhatsApp automation', cut: 'bubble', face: `bg-blush text-ink ${TEXT}`, plate: 'blue', x: 0.5, y: 0.46, r: 4 },
  {
    label: 'Operations platforms',
    body: <>Operations<br />platforms</>,
    cut: 'card', face: `bg-paper text-ink ${SAYS}`, plate: 'blue', x: 0.87, y: 0.38, r: -5,
  },
  { label: 'Websites', cut: 'seal', face: `bg-blue text-blush ${SAYS} !text-[22px] sm:!text-[clamp(28px,2.2vw,38px)]`, plate: 'pink', x: 0.86, y: 0.62, r: 12 },
  { label: 'Build or buy?', cut: 'pinked', face: `bg-ink text-paper ${TEXT}`, plate: 'pink', x: 0.88, y: 0.06, r: 9 },
];

// Smaller sheets get their own scatter: [centre x, top y] as fractions.
const TABLET_SPOTS = [[0.3, 0.04], [0.68, 0.2], [0.36, 0.38], [0.7, 0.55], [0.25, 0.62], [0.72, 0.02]];
// Phones: four loose rows, the seal on the right, so every label stays readable at rest
// from 360px up, and the tilted corners stay on the screen.
const PHONE_SPOTS = [[0.2, 0.02], [0.62, 0.04], [0.33, 0.3], [0.32, 0.56], [0.82, 0.3], [0.75, 0.78]];

// Where every plate sits when the sticker is lying flat on the paper.
const REST = { '--plate-x': '4px', '--plate-y': '4px' } as CSSProperties;

function Playground() {
  const area = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const box = area.current;
    if (!box) return;
    const state = STICKERS.map((s) => ({
      x: 0, y: 0, vx: 0, vy: 0, r: s.r, vr: 0, w: 0, h: 0,
      drag: false, px: 0, py: 0, ox: 0, oy: 0,
      // Peel adds a little extra tilt and size while a sticker is held up off the sheet.
      peel: 0, scale: 1,
    }));
    let raf = 0;

    const paint = () => {
      state.forEach((s, i) => {
        const el = els.current[i];
        if (el) el.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) rotate(${s.r + s.peel}deg) scale(${s.scale})`;
      });
    };

    const layout = () => {
      const W = box.clientWidth;
      const H = box.clientHeight;
      const spots = W < 640 ? PHONE_SPOTS : W < 1024 ? TABLET_SPOTS : null;
      state.forEach((s, i) => {
        const el = els.current[i];
        if (!el) return;
        s.w = el.offsetWidth;
        s.h = el.offsetHeight;
        const fx = spots ? spots[i][0] : STICKERS[i].x;
        const fy = spots ? spots[i][1] : STICKERS[i].y;
        // A tilted sticker's corners reach past its box; keep them (and the 4px plate) on the sheet.
        const a = (Math.abs(STICKERS[i].r) * Math.PI) / 180;
        const ex = Math.ceil((s.w * Math.cos(a) + s.h * Math.sin(a) - s.w) / 2) + 2;
        const ey = Math.ceil((s.w * Math.sin(a) + s.h * Math.cos(a) - s.h) / 2) + 2;
        s.x = Math.min(W - s.w - ex - 4, Math.max(ex, fx * W - s.w / 2));
        s.y = Math.min(H - s.h - ey - 4, Math.max(ey, fy * H));
      });
      paint();
    };

    const step = () => {
      raf = 0;
      const W = box.clientWidth;
      const H = box.clientHeight;
      let moving = false;
      state.forEach((s) => {
        if (s.drag) return;
        s.x += s.vx;
        s.y += s.vy;
        s.r += s.vr;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.vr *= 0.92;
        if (s.x < 0) { s.x = 0; s.vx = Math.abs(s.vx) * 0.6; }
        if (s.y < 0) { s.y = 0; s.vy = Math.abs(s.vy) * 0.6; }
        if (s.x > W - s.w) { s.x = W - s.w; s.vx = -Math.abs(s.vx) * 0.6; }
        if (s.y > H - s.h) { s.y = H - s.h; s.vy = -Math.abs(s.vy) * 0.6; }
        if (Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.vr) > 0.05) moving = true;
      });
      paint();
      if (moving) raf = requestAnimationFrame(step);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };

    const ro = new ResizeObserver(layout);
    ro.observe(box);
    document.fonts.ready.then(layout);

    // One set of hands per sticker: pick up at a point, follow it, lay it back down.
    const hands = (s: (typeof state)[number], i: number) => {
      const el = els.current[i]!;
      let lastT = 0;
      let hold = 0;
      let sx = 0;
      let sy = 0;

      // The second plate slides further out of register as the piece leaves the paper.
      const plate = (px: number, ease: string, duration: number) =>
        gsap.to(el, { '--plate-x': `${px}px`, '--plate-y': `${px}px`, ease, duration, overwrite: 'auto' });

      // Held still for a moment, a corner comes unstuck: the sticker peels up and tilts.
      const peel = () => {
        plate(13, LIFT, 0.45);
        gsap.to(s, { scale: 1.06, peel: s.r >= 0 ? 4 : -4, ease: LIFT, duration: 0.45, overwrite: true, onUpdate: paint });
        play('paper');
      };

      const down = (x: number, y: number) => {
        s.drag = true;
        s.px = sx = x;
        s.py = sy = y;
        s.ox = x - s.x;
        s.oy = y - s.y;
        s.vx = s.vy = 0;
        lastT = performance.now();
        el.style.zIndex = String(10 + Date.now() % 1000);
        plate(9, LIFT, 0.4);
        play('lift');
        window.clearTimeout(hold);
        hold = window.setTimeout(peel, 350);
      };
      const move = (x: number, y: number) => {
        if (!s.drag) return;
        // Moving means dragging, not holding: the peel never starts.
        if (Math.abs(x - sx) + Math.abs(y - sy) > 4) window.clearTimeout(hold);
        const now = performance.now();
        const dt = Math.max(1, now - lastT) / 16.7;
        s.vx = (x - s.px) / dt;
        s.vy = (y - s.py) / dt;
        s.vr = s.vx * 0.15;
        s.px = x;
        s.py = y;
        lastT = now;
        s.x = x - s.ox;
        s.y = y - s.oy;
        s.r += s.vr * 0.3;
        paint();
      };
      // Laid back down: the plate snaps into register and the peel flattens, fast with a hard stop.
      const up = () => {
        if (!s.drag) return;
        s.drag = false;
        window.clearTimeout(hold);
        plate(4, DROP, 0.3);
        gsap.to(s, { scale: 1, peel: 0, ease: DROP, duration: 0.3, overwrite: true, onUpdate: paint });
        play('tap');
        kick();
      };
      const reset = () => {
        window.clearTimeout(hold);
        gsap.killTweensOf(el);
        gsap.killTweensOf(s);
        // A copy: React freezes the style object it was given, and GSAP writes into its vars.
        gsap.set(el, { ...REST });
        s.drag = false;
        s.peel = 0;
        s.scale = 1;
      };
      return { el, down, move, up, reset };
    };

    // A mouse or pen picks a sticker up straight away. Reduced motion keeps them glued down.
    const mm = gsap.matchMedia(box);
    mm.add('(pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
      const offs = state.map((s, i) => {
        const { el, down, move, up, reset } = hands(s, i);
        const onDown = (e: PointerEvent) => {
          if (e.button !== 0) return;
          el.setPointerCapture(e.pointerId);
          down(e.clientX, e.clientY);
        };
        const onMove = (e: PointerEvent) => move(e.clientX, e.clientY);
        el.addEventListener('pointerdown', onDown);
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        return () => {
          el.removeEventListener('pointerdown', onDown);
          el.removeEventListener('pointermove', onMove);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
          reset();
        };
      });
      return () => {
        offs.forEach((off) => off());
        cancelAnimationFrame(raf);
        raf = 0;
        paint();
      };
    });

    // On a phone a thumb on the slab means "scroll the page", so a sticker only comes up after a
    // short hold. Until then the page scrolls as normal. Once up it stays on this sheet of paper.
    mm.add('(pointer: coarse) and (prefers-reduced-motion: no-preference)', () => {
      const offs = state.map((s, i) => {
        const { el, down, move, up, reset } = hands(s, i);
        const keep = (x: number, y: number) => {
          const W = box.clientWidth;
          const H = box.clientHeight;
          move(Math.min(Math.max(x, s.ox), W - s.w + s.ox), Math.min(Math.max(y, s.oy), H - s.h + s.oy));
        };
        const off = holdToPick(el, {
          // Finger positions are on screen; the sheet keeps its own coordinates.
          pick: (x, y) => {
            const r = box.getBoundingClientRect();
            down(x - r.left, y - r.top);
          },
          move: (x, y) => {
            const r = box.getBoundingClientRect();
            keep(x - r.left, y - r.top);
          },
          // The throw is measured over the last few moves (px per ms); the sheet counts in frames.
          drop: (vx, vy) => {
            s.vx = vx * 16.7;
            s.vy = vy * 16.7;
            s.vr = s.vx * 0.15;
            up();
          },
        });
        return () => {
          off();
          reset();
        };
      });
      return () => {
        offs.forEach((off) => off());
        cancelAnimationFrame(raf);
        raf = 0;
        paint();
      };
    });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      drop(mm);
    };
  }, []);

  return (
    <div
      ref={area}
      aria-hidden="true"
      className="pointer-events-none z-20 max-lg:relative max-lg:-mx-[2.2vw] max-lg:mt-6 max-sm:h-[280px] sm:max-lg:h-[420px] lg:absolute lg:inset-0"
    >
      {STICKERS.map((s, i) => (
        <div
          key={s.label}
          ref={(el) => { els.current[i] = el; }}
          data-cursor="Drag"
          style={s.plate === 'pink' ? { ...REST, '--plate-ink': PINK_TWICE } as CSSProperties : REST}
          className={`diecut pointer-events-auto absolute left-0 top-0 select-none pointer-fine:motion-safe:cursor-grab pointer-fine:motion-safe:touch-none pointer-fine:motion-safe:active:cursor-grabbing pointer-coarse:touch-pan-y pointer-coarse:touch-pinch-zoom [-webkit-touch-callout:none] ${s.plate === 'blue' ? 'plate-blue' : ''}`}
        >
          <div
            className={`relative whitespace-nowrap ${CUT[s.cut]} ${s.face}`}
            style={s.cut === 'seal' ? { clipPath: SEAL } : undefined}
          >
            {s.body ?? s.label}
          </div>
        </div>
      ))}
    </div>
  );
}

// A marker loop drawn around one word as the section comes into view, like a note on a proof.
function Scribble() {
  const svg = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    const el = path.current;
    const root = svg.current;
    if (!el || !root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.style.strokeDasharray = 'none';
      return;
    }
    // Hidden until it is drawn: one dash far longer than the loop, pushed fully off the path.
    el.style.strokeDasharray = '100000px';
    el.style.strokeDashoffset = '100000px';

    // The stroke ignores the stretch of the SVG, so measure the loop at its on-screen size.
    // Rounding up is safe: the pen just finishes a touch early.
    const reach = () => {
      const m = el.getScreenCTM();
      const k = m ? Math.max(1, Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) : 1;
      return Math.ceil(el.getTotalLength() * k) + 8;
    };

    const ctx = gsap.context(() => {}, root);
    // The pen moves at one steady speed, then the dash is dropped so the finished loop is whole.
    const draw = () => {
      const d = reach();
      el.style.strokeDasharray = `${d}px`;
      gsap.fromTo(
        el,
        { strokeDashoffset: d },
        { strokeDashoffset: 0, duration: 0.9, ease: FEED, onComplete: () => { el.style.strokeDasharray = 'none'; } },
      );
    };
    ctx.add(() => {
      ScrollTrigger.create({ trigger: root, start: 'top 80%', once: true, onEnter: () => ctx.add(draw) });
    });
    return () => drop(ctx);
  }, []);
  return (
    <svg
      ref={svg}
      aria-hidden="true"
      viewBox="0 0 400 160"
      preserveAspectRatio="none"
      className="pointer-events-none absolute left-[-9%] top-[-14%] h-[128%] w-[118%] overflow-visible"
    >
      <defs>
        {/* Noise nudges the line a few units either way, so it wobbles like a felt tip on rough paper. */}
        <filter id="marker-wobble" x="-10%" y="-20%" width="120%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <path
        ref={path}
        d="M232 18 C150 6 46 18 20 62 C-2 102 70 142 196 144 C312 146 392 120 386 74 C380 30 300 10 214 14 C170 16 128 24 96 34"
        fill="none"
        stroke="#141e70"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        filter="url(#marker-wobble)"
      />
    </svg>
  );
}

// The tear-off strip along the bottom of the flyer: take one and you have the address.
const TABS = [
  { href: LINKEDIN, label: 'LinkedIn', note: 'mitmakwana', ext: true },
  { href: GITHUB, label: 'GitHub', note: 'MitMakwana13', ext: true },
  { href: RESUME, label: 'Resume', note: 'PDF', ext: true },
];

export default function Contact() {
  const section = useRef<HTMLElement>(null);
  const stamp = useRef<(() => void) | null>(null);
  const timer = useRef(0);
  const [copied, setCopied] = useState(false);

  useLayoutEffect(() => {
    const root = section.current;
    if (!root) return;
    const ctx = gsap.context(() => {}, root);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stamp.current = () => {
      if (reduce) return;
      ctx.add(() => {
        gsap
          .timeline()
          // Raised off the paper, then down hard and flat.
          .to('[data-stamp]', { scale: 1.14, rotate: -9, ease: LIFT, duration: 0.12 })
          .to('[data-stamp]', { scale: 1, rotate: -5, ease: DROP, duration: 0.2 })
          // One mechanical jolt as it bottoms out, two frames and done.
          .to('[data-stamp]', { x: 2, ease: 'steps(2)', duration: 0.1 })
          .set('[data-stamp]', { x: 0 });
      });
    };
    return () => {
      stamp.current = null;
      window.clearTimeout(timer.current);
      drop(ctx);
    };
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      play('stamp');
      buzz(SNAP);
      setCopied(true);
      stamp.current?.();
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
    }
  };

  return (
    <section ref={section} id="contact" aria-labelledby="contact-title" className="relative flex min-h-[100svh] flex-col overflow-hidden bg-pink text-ink">

      <div className="pointer-events-none flex flex-1 flex-col px-[2.2vw] lg:relative pt-[clamp(110px,16vh,190px)]">
        <h2 id="contact-title" className="display max-w-[10ch] text-[clamp(72px,10.4vw,200px)] text-blue mix-blend-multiply">
          Let's build the{' '}
          <span className="relative inline-block">
            useful
            <Scribble />
          </span>{' '}
          kind
        </h2>

        <p className="mt-8 max-w-[34ch] text-[clamp(18px,1.4vw,24px)] font-medium leading-[1.4] max-sm:mt-5">
          Hiring for an AI role, or have a business problem that might need AI? Write to me. I'll tell you honestly if
          AI isn't the answer.
        </p>
        <Playground />
        <p className="sr-only">I build AI agents, RAG with sources, WhatsApp automation, operations platforms and websites, and help decide whether to build or buy.</p>

        {/* The bottom padding clears the fixed Sound toggle (its 48px plus its edge offset), so the last line is never under it. */}
        <div className="pointer-events-auto mt-auto flex flex-col gap-8 pb-[calc(max(var(--edge),env(safe-area-inset-bottom))+68px)] pt-8 sm:pt-10 lg:pt-16">
          {/* A paper flyer pinned to the pink: the address on it, the tear-off strip below. */}
          <div className="relative z-30 w-full max-w-[min(100%,1040px)] lg:w-fit">
            <div
              className="plate plate-blue relative flex flex-wrap items-center gap-x-8 gap-y-5 bg-[#fbfaf7] px-[clamp(16px,2.4vw,40px)] pb-[clamp(20px,2.4vw,36px)] pt-[clamp(18px,2.2vw,32px)]"
              style={REST}
            >
              {/* On touch there is no hover, so the email keeps a thin rule under it to say "this is a link".
                  The padding makes it at least a 44px target; the negative margin and content-box origin keep the look.
                  The address never breaks: it is about 11.6em wide, so 80px is the most the flyer's 1040px holds on one line. */}
              <a href={`mailto:${EMAIL}`} className="ink-link display -my-[max(8px,calc(23px-0.5em))] w-fit whitespace-nowrap py-[max(8px,calc(23px-0.5em))] [background-origin:content-box] text-[clamp(26px,4.6vw,80px)] max-lg:text-[7vw] !leading-[1] text-ink [@media(hover:none)]:[background-size:100%_0.08em]">
                {EMAIL}
              </a>
              {/* A rubber stamp, inked blue: two rules round the word, pressed in at a slant. */}
              <button
                type="button"
                data-stamp
                onClick={copy}
                className="-rotate-5 rounded-[9px] border-[3px] border-blue p-[3px] text-blue mix-blend-multiply focus-visible:outline-ink"
              >
                <span aria-live="polite" className="display block min-w-[5.4em] rounded-[5px] border border-blue px-3 pb-1 pt-1.5 text-[clamp(22px,1.8vw,30px)]">
                  {copied ? 'Copied' : 'Copy email'}
                </span>
              </button>
            </div>

            {/* The tear-off strip: cut apart, still joined to the sheet along a perforation. */}
            <ul className="relative grid grid-cols-3 gap-[3px]">
              {TABS.map((t) => (
                <li key={t.label}>
                  <a
                    href={t.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={REST}
                    className="plate plate-blue group flex h-[clamp(84px,6.6vw,104px)] border-t-2 border-dashed border-blue/40 origin-top-left flex-col justify-between bg-[#fbfaf7] px-[clamp(12px,1.6vw,24px)] pb-3 pt-4 text-ink transition-[rotate,translate] duration-300 ease-[var(--ease-print)] hover:rotate-[3.5deg] hover:[--plate-x:7px] hover:[--plate-y:7px] focus-visible:outline-ink motion-reduce:transition-none motion-reduce:hover:rotate-0"
                  >
                    <span className="display text-[clamp(26px,2.3vw,42px)] text-blue">{t.label}</span>
                    <span className="pixel truncate text-[13px] text-ink/80 sm:text-[14px]">{t.note}</span>
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <footer className="flex flex-col gap-2 border-t-2 border-ink/25 pt-5 text-[15px] leading-[1.45] sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
            <p className="text-pretty">Designed and built by Mit Makwana, 2026.</p>
            <p className="pixel text-pretty">Printed in two inks: blue and fluorescent pink.</p>
          </footer>
        </div>
      </div>
    </section>
  );
}
