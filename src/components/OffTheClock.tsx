import { useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import type { Draggable } from 'gsap/Draggable';
import { play } from '../lib/sound';
import { DROP, LIFT } from '../lib/motion';
import { holdToPick } from '../lib/haptics';

/*
  The person behind the work, printed like everything else: each photo is two
  real halftone plates (scripts/riso_halftone.py), blue at 15 degrees and pink
  at 75, stacked with multiply. The portrait's pink plate drifts out of
  register under the cursor (or a sliding finger) and settles back when you leave.
*/

// Nine prints scattered on a table. Most captions are Mit's own, from the posts. Blinds, dog, sea and
// gallery carry plain descriptions of the scene until he supplies his own lines.
// `at` places each print on desktop as a share of the table; `r` is the angle it was dropped at.
const prints = [
  { src: 'blinds', alt: 'Mit sitting on the floor under window blinds, lit by a lamp', date: '05 Jan 2022', note: 'lamp light, blinds down', r: -6, at: 'lg:left-[1.5%] lg:top-[5%]' },
  { src: 'dog', alt: 'Mit in a car, holding a golden retriever puppy', date: '05 Jul 2025', note: 'co-pilot', r: -2, at: 'lg:left-[21%] lg:top-[0%]' },
  { src: 'sea', alt: 'Mit sitting on a sea wall at sunset', date: '01 May 2024', note: 'sea wall, last light', r: 4, at: 'lg:left-[41%] lg:top-[7%]' },
  { src: 'mirror', alt: 'Mit taking a mirror selfie in sunglasses', date: '18 Feb 2024', note: "Don't even know anymore.", r: 7, at: 'lg:left-[61%] lg:top-[1%]' },
  { src: 'aquarium', alt: 'Mit in silhouette in front of a glowing aquarium full of fish', date: '10 Nov 2023', note: '🔮', r: -5, at: 'lg:left-[81%] lg:top-[9%]' },
  { src: 'eighteen', alt: 'Mit smiling over a birthday cake with lit candles', date: '18 Aug 2022', note: 'eighteen on 18', r: 5, at: 'lg:left-[9%] lg:top-[45%]' },
  { src: 'pond', alt: 'Mit sitting by a lily pond in a garden', date: '16 May 2022', note: 'mesmerised', r: -4, at: 'lg:left-[30%] lg:top-[41%]' },
  { src: 'gallery', alt: 'Mit looking at a painting with concentric rings in a gallery', date: '06 Apr 2023', note: 'lost in the rings', r: 3, at: 'lg:left-[51%] lg:top-[47%]' },
  { src: 'bench', alt: 'Mit sitting on a tiled bench beside plants', date: '05 Jul 2022', note: "it doesn't works but it works", r: -7, at: 'lg:left-[71%] lg:top-[43%]' },
];

function Plates({ name, alt, className = '', cursor }: { name: string; alt: string; className?: string; cursor?: string }) {
  return (
    <div className={`relative overflow-hidden bg-paper ${className}`} data-cursor={cursor}>
      <img src={`/me/${name}-blue.webp`} alt={alt} loading="lazy" decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover mix-blend-multiply" />
      <img
        src={`/me/${name}-pink.webp`}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className="ott-pink absolute inset-0 h-full w-full object-cover mix-blend-multiply"
      />
    </div>
  );
}

export default function OffTheClock() {
  const root = useRef<HTMLElement>(null);
  // iOS asks before a page may read tilt, so there the visitor turns it on with a tap.
  const startTilt = useRef<(() => void) | null>(null);
  const [tiltAsk, setTiltAsk] = useState<'hidden' | 'ask' | 'on' | 'denied'>('hidden');

  const askTilt = async () => {
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> };
    try {
      const answer = await DOE.requestPermission?.();
      if (answer === 'granted') {
        startTilt.current?.();
        setTiltAsk('on');
        play('squish');
      } else setTiltAsk('denied');
    } catch {
      setTiltAsk('denied');
    }
  };

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = root.current!;
    const ctx = gsap.context(() => {
      // The portrait prints into register as it scrolls into place.
      gsap.fromTo('.ott-portrait .ott-pink', { x: -26, y: 18 }, {
        x: 0,
        y: 0,
        ease: 'none',
        scrollTrigger: { trigger: '.ott-portrait', start: 'top bottom', end: 'center 60%', scrub: 0.8 },
      });
      // The small prints are dealt onto the table.
      const wide = window.matchMedia('(min-width: 1024px)').matches;
      gsap.set('.ott-print', { rotate: (i) => prints[i].r * (wide ? 1 : 0.5) });
      gsap.from('.ott-print', {
        yPercent: 40,
        rotate: (i) => (i % 2 ? 14 : -14),
        opacity: 0,
        duration: 1.1,
        ease: 'expo.out',
        stagger: { each: 0.07, from: 'random' },
        scrollTrigger: { trigger: '.ott-strip', start: 'top 80%', once: true },
      });
    }, el);

    // The prints are a pile on a table: pick one up, toss it, it slides to a stop.
    let drags: Draggable[] = [];
    const mm = gsap.matchMedia();
    // `any` always matches: gsap only runs this when at least one condition is true, and a phone matches neither of the others.
    mm.add({ desk: '(min-width: 1024px) and (pointer: fine)', wide: '(min-width: 1024px)', any: 'all' }, (mc) => {
      const { desk, wide } = mc.conditions as { desk: boolean; wide: boolean };
      const pile = el.querySelector<HTMLElement>('.ott-strip')!;
      const cards = gsap.utils.toArray<HTMLElement>('.ott-print', el);
      if (!desk) {
        // On touch the prints sit in a grid. Hold one to lift it off and drag it about. Let go and it
        // is thrown a little way and stays where it lands, on top, as it does on a desk.
        let top = 30;
        const offs = cards.map((card) => {
          const plate = card.firstElementChild as HTMLElement;
          let bx = 0;
          let by = 0;
          let back: gsap.core.Timeline | null = null;
          const put = (x: number, y: number) => gsap.set(card, { x: x + bx, y: y + by });
          const off = holdToPick(card, {
            pick: (x, y) => {
              back?.kill();
              // Pick it up where it is, even if it was still on its way home.
              bx = (gsap.getProperty(card, 'x') as number) - x;
              by = (gsap.getProperty(card, 'y') as number) - y;
              card.style.zIndex = String(++top);
              card.dataset.held = '1';
              play('lift');
              gsap.to(card, { scale: 1.06, rotate: 0, duration: 0.35, ease: LIFT, overwrite: 'auto' });
              gsap.to(plate, { '--plate-x': '14px', '--plate-y': '12px', duration: 0.35, ease: LIFT, overwrite: 'auto' });
            },
            move: put,
            drop: (vx, vy) => {
              play('tap');
              delete card.dataset.held;
              const x = gsap.getProperty(card, 'x') as number;
              const y = gsap.getProperty(card, 'y') as number;
              const fling = gsap.utils.clamp(-90, 90);
              // It stays on the table: the throw stops at the section's edges.
              const minX = -card.offsetLeft;
              const maxX = el.clientWidth - card.offsetLeft - card.offsetWidth;
              const minY = -card.offsetTop;
              const maxY = el.clientHeight - card.offsetTop - card.offsetHeight;
              gsap.to(plate, { '--plate-x': '4px', '--plate-y': '4px', duration: 0.3, ease: DROP, overwrite: 'auto' });
              back = gsap
                .timeline()
                // The throw carries it on a little, and it lands there with a fresh angle.
                .to(card, { x: gsap.utils.clamp(minX, maxX, x + fling(vx * 110)), y: gsap.utils.clamp(minY, maxY, y + fling(vy * 110)), duration: 0.3, ease: LIFT })
                .to(card, { scale: 1, rotate: gsap.utils.random(-(wide ? 9 : 4.5), wide ? 9 : 4.5), duration: 0.9, ease: 'expo.out' }, 0);
            },
          });
          return () => {
            off();
            back?.kill();
            gsap.killTweensOf(card, 'x,y,scale');
            gsap.killTweensOf(plate);
            gsap.set(card, { x: 0, y: 0, scale: 1 });
            card.style.zIndex = '';
            gsap.set(plate, { '--plate-x': '4px', '--plate-y': '4px' });
            delete card.dataset.held;
          };
        });
        return () => offs.forEach((off) => off());
      }
      let cancelled = false;
      // Drag and inertia only matter on a desktop with a mouse, so they load on demand.
      Promise.all([import('gsap/Draggable'), import('gsap/InertiaPlugin')]).then(([d, i]) => {
        if (cancelled) return;
        gsap.registerPlugin(d.Draggable, i.InertiaPlugin);
        drags = cards.flatMap((card) =>
          d.Draggable.create(card, {
            type: 'x,y',
            bounds: el,
            inertia: true,
            zIndexBoost: true,
            onPress: () => {
              play('lift');
              // Lifted off the table, the print's second plate slides out of register.
              gsap.to(card, { scale: 1.05, rotate: 0, duration: 0.35, ease: LIFT, overwrite: 'auto' });
              gsap.to(card.firstElementChild, { '--plate-x': '14px', '--plate-y': '12px', duration: 0.35, ease: LIFT });
            },
            onRelease: () => {
              play('tap');
              // Lands with a fresh, slightly random angle, the way a dropped photo does.
              gsap.to(card, { scale: 1, rotate: gsap.utils.random(-9, 9), duration: 0.9, ease: 'expo.out' });
              gsap.to(card.firstElementChild, { '--plate-x': '4px', '--plate-y': '4px', duration: 0.3, ease: DROP });
            },
          }),
        );
        pile.querySelectorAll('.ott-print').forEach((n) => n.setAttribute('data-cursor', 'Drag'));
      });
      pile.dataset.live = '1';
      return () => {
        cancelled = true;
        pile.querySelectorAll('.ott-print').forEach((n) => n.removeAttribute('data-cursor'));
        drags.forEach((d) => d.kill());
        drags = [];
        delete pile.dataset.live;
      };
    });

    // Knock the portrait's pink plate off register with the cursor, or on touch by sliding a
    // finger across it (vertical swipes still scroll: the portrait only claims sideways moves).
    const portrait = el.querySelector<HTMLElement>('.ott-portrait')!;
    const pink = portrait.querySelector<HTMLElement>('.ott-pink')!;
    const qx = gsap.quickTo(pink, 'xPercent', { duration: 0.9, ease: 'power3' });
    const qy = gsap.quickTo(pink, 'yPercent', { duration: 0.9, ease: 'power3' });
    const shove = gsap.utils.clamp(-7, 7);
    let finger: { id: number; x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || finger) return;
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      const r = portrait.getBoundingClientRect();
      if (e.pointerType === 'touch') {
        if (finger?.id !== e.pointerId) return;
        // The plate is pushed the way the finger goes, as if smearing wet ink.
        qx(shove(((e.clientX - finger.x) / r.width) * 16));
        qy(shove(((e.clientY - finger.y) / r.height) * 6));
        return;
      }
      if (e.pointerType !== 'mouse') return;
      qx(((e.clientX - r.left) / r.width - 0.5) * -5);
      qy(((e.clientY - r.top) / r.height - 0.5) * -5);
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        if (finger?.id !== e.pointerId) return;
        finger = null;
      }
      qx(0);
      qy(0);
    };
    // A lifted finger lets the plate ease back. A mouse button coming up changes nothing.
    const onUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') onLeave(e);
    };
    portrait.addEventListener('pointerdown', onDown);
    portrait.addEventListener('pointermove', onMove);
    portrait.addEventListener('pointerleave', onLeave);
    portrait.addEventListener('pointerup', onUp);
    portrait.addEventListener('pointercancel', onUp);

    // On a phone the pink plate also leans as the phone tilts. Android reports tilt freely;
    // iOS only after the visitor allows it, from the "Tilt it too" button under the portrait.
    let stopTilt = () => {};
    const DOE = window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & { requestPermission?: unknown }) | undefined;
    const needsAsk = !!DOE && typeof DOE.requestPermission === 'function';
    const tilt = () => {
      stopTilt();
      let base: { b: number; g: number } | null = null;
      const lean = gsap.utils.clamp(-4, 4);
      const onTilt = (e: DeviceOrientationEvent) => {
        if (e.beta == null || e.gamma == null || finger) return;
        if (!base) base = { b: e.beta, g: e.gamma };
        // The rest position drifts toward however the phone is held, so the plate settles back into register.
        base.b += (e.beta - base.b) * 0.02;
        base.g += (e.gamma - base.g) * 0.02;
        qx(lean((e.gamma - base.g) * 0.25));
        qy(lean((e.beta - base.b) * 0.25));
      };
      // Only listen while the portrait is on screen.
      const io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) window.addEventListener('deviceorientation', onTilt);
        else {
          window.removeEventListener('deviceorientation', onTilt);
          base = null;
        }
      });
      io.observe(portrait);
      stopTilt = () => {
        io.disconnect();
        window.removeEventListener('deviceorientation', onTilt);
      };
    };
    if (DOE && window.matchMedia('(pointer: coarse)').matches) {
      if (needsAsk) {
        startTilt.current = tilt;
        setTiltAsk('ask');
      } else tilt();
    }

    return () => {
      stopTilt();
      startTilt.current = null;
      portrait.removeEventListener('pointerdown', onDown);
      portrait.removeEventListener('pointermove', onMove);
      portrait.removeEventListener('pointerleave', onLeave);
      portrait.removeEventListener('pointerup', onUp);
      portrait.removeEventListener('pointercancel', onUp);
      drop(mm);
      drop(ctx);
    };
  }, []);

  return (
    <section ref={root} id="me" aria-labelledby="me-title" className="relative overflow-hidden px-[2.2vw] py-[clamp(96px,14vh,180px)]">
      <div className="grid grid-cols-12 gap-x-6 gap-y-12">
        <figure className="col-span-12 lg:col-span-6">
          <Plates
            name="portrait"
            cursor="Move"
            alt="Mit Makwana driving, in sunglasses and a checked shirt"
            className="ott-portrait aspect-[4/5] w-full touch-pan-y touch-pinch-zoom rounded-[4px]"
          />
          <figcaption className="pixel mt-3 text-[14px] text-blue">
            Two plates, blue and pink. <span className="pointer-coarse:hidden">Move over it.</span>
            <span className="hidden pointer-coarse:inline">{tiltAsk === 'on' ? 'Slide across it, or tilt your phone.' : 'Slide across it.'}</span>
          </figcaption>
          {tiltAsk === 'ask' && (
            <button
              type="button"
              onClick={askTilt}
              className="pixel mt-3 inline-flex min-h-11 items-center rounded-full bg-paper px-4 text-[14px] text-blue shadow-[0_0_0_1.5px_rgba(48,73,224,0.35),3px_3px_0_0_#ff4fa3] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[0_0_0_1.5px_rgba(48,73,224,0.35),1px_1px_0_0_#ff4fa3]"
            >
              Tilt it too
            </button>
          )}
        </figure>

        <div className="col-span-12 flex flex-col justify-between gap-10 lg:col-span-5 lg:col-start-8 lg:pb-[2.4em]">
          <h2 id="me-title" className="display text-[clamp(72px,9.4vw,180px)] text-blue">
            Off the clock
          </h2>
          <blockquote className="max-w-[15ch] text-[clamp(34px,3.6vw,68px)] font-semibold leading-[1.02] tracking-[-0.025em] text-ink">
            Romanticizing physics, music and good design.
          </blockquote>
        </div>
      </div>

      {/* The table: a scatter of prints on desktop that can be picked up and thrown; a tidy grid elsewhere. */}
      <div className="mt-[clamp(64px,12vh,140px)]">
        <p className="pixel mb-6 text-[14px] text-blue lg:mb-2">
          {/* Each line only shows where it is true: mouse on a wide screen, touch anywhere, or no drag at all. */}
          <span className="hidden lg:pointer-fine:motion-safe:inline">Pick them up. They are only prints.</span>
          <span className="hidden pointer-coarse:motion-safe:inline">Hold a print to pick it up.</span>
          <span className="lg:pointer-fine:motion-safe:hidden pointer-coarse:motion-safe:hidden">A few prints from the last few years.</span>
        </p>
        <ul className="ott-strip grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:relative lg:block lg:aspect-[1440/860]">
          {prints.map((p) => (
            // pan-y: a swipe that starts on a print still scrolls; only a held print is dragged.
            <li key={p.src} className={`ott-print relative touch-pan-y touch-pinch-zoom select-none [-webkit-touch-callout:none] lg:absolute lg:w-[17.5%] ${p.at}`}>
              <div className="plate plate-blue bg-[#fbfaf7] p-2 pb-3 lg:p-2.5 lg:pb-3.5">
                <Plates name={p.src} alt={p.alt} className="aspect-[4/5] w-full" />
                {/* A word too long to share the line with the date ("mesmerised") would run out of the card on
                    phones under 390px, so there that caption puts its date on a line of its own. */}
                <div
                  className={`pixel mt-2 flex items-baseline justify-between gap-3 text-[12px] leading-tight lg:text-[13px] ${
                    p.note.split(' ').some((w) => w.length > 9) ? 'max-[389px]:flex-col max-[389px]:gap-0.5' : ''
                  }`}
                >
                  <span className="text-ink">{p.note}</span>
                  {/* Dates in the sans: Pixelify's 5 reads as an S. */}
                  <span className="pixel-num shrink-0 text-[12px] text-ink/70">{p.date}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
