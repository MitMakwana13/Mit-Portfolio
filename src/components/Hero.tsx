import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import InkHero from './InkHero';
import { pageReveal } from '../lib/intro';

export default function Hero() {
  const root = useRef<HTMLElement>(null);

  // The copy prints in line by line once the loader has lifted.
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let alive = true;
    const ctx = gsap.context(() => {
      gsap.set('.hero-in', { clipPath: 'inset(0 0 100% 0)', y: 24 });
    }, root.current!);
    pageReveal().then(() => {
      if (!alive) return;
      ctx.add(() => {
        gsap.to('.hero-in', { clipPath: 'inset(0 0 0% 0)', y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.12, delay: 0.1 });
      });
    });
    return () => {
      alive = false;
      drop(ctx);
    };
  }, []);

  return (
    <section
      ref={root}
      id="top"
      // pan-y: a sideways finger drag pushes the ink instead of the page; vertical swipes still scroll and pinch still zooms.
      className="relative h-[100svh] min-h-[620px] w-full cursor-crosshair touch-pan-y touch-pinch-zoom overflow-hidden select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]"
    >
      <InkHero />
      <h1 className="sr-only">Mit Makwana, AI engineer in Surat, India</h1>

      <div className="pointer-events-none relative z-10 grid h-full content-start grid-cols-12 gap-x-6 px-[max(2.2vw,env(safe-area-inset-left))] pt-[max(clamp(96px,15vh,160px),calc(env(safe-area-inset-top)+84px))]">
        <p className="hero-in col-span-12 max-w-[21ch] text-[clamp(26px,2.35vw,44px)] font-semibold leading-[1.08] tracking-[-0.02em] text-ink md:col-span-6 lg:col-span-5">
          AI engineer in Surat. I build AI and software that pays for itself, and I switch it off when it doesn't.
        </p>

        <div className="hero-in col-span-12 mt-6 flex flex-col gap-1 text-[15px] leading-snug text-ink md:col-span-4 md:col-start-9 md:mt-2 lg:col-span-3 lg:col-start-10">
          <p className="font-semibold">Open to full-time and contract roles.</p>
          <p>MSc AI at AURO University, working toward Chief AI Officer.</p>
          <p className="pixel mt-4 text-blue">
            {/* Said for the hand that is holding it: a mouse, or a finger. */}
            <span className="pointer-coarse:hidden">Move to smudge the ink. Click to print a drop.</span>
            <span className="hidden pointer-coarse:inline">Drag a finger to smudge the ink. Tap to print a drop.</span>
          </p>
        </div>
      </div>
    </section>
  );
}
