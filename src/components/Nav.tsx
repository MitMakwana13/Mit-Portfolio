import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { RESUME } from '../data';
import { caseBySlug } from '../cases';
import { usePath } from '../lib/router';
import { introDone } from '../lib/intro';
import { getLenis } from '../lib/lenis';
import { REVEAL } from '../lib/motion';
import { onSound, play, setSound, soundOn } from '../lib/sound';

// A small paper sticker in the corner, always within reach: four bars lie flat when
// sound is off and bounce like a level meter when it is on.
// It keeps clear of the home indicator and rounded corners on phones (safe-area insets).
// On phones it is a touch smaller (still a 44px target) so it covers less of the lines it passes;
// the Contact footer leaves room under it, so at the foot of the page it never hides text.
export function SoundToggle() {
  const [on, setOn] = useState(soundOn);
  useEffect(() => {
    const off = onSound(setOn);
    return () => {
      off();
    };
  }, []);
  const label = on ? 'Sound on' : 'Sound off';
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Sound"
      data-cursor={label}
      title={label}
      onClick={() => setSound(!on)}
      className="fixed bottom-[max(var(--edge),env(safe-area-inset-bottom))] right-[max(var(--edge),env(safe-area-inset-right))] z-50 flex h-12 w-12 max-md:h-11 max-md:w-11 items-center justify-center rounded-full bg-paper text-ink shadow-[0_0_0_1.5px_rgba(20,30,112,0.13),3px_3px_0_0_#3049e0] transition-colors duration-300 [-webkit-tap-highlight-color:transparent] hover:bg-pink active:bg-pink"
    >
      <span aria-hidden="true" className={`flex h-4 items-end gap-[3px] ${on ? 'sound-on' : ''}`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="sound-bar w-[3px] rounded-[1px] bg-ink" style={{ animationDelay: `${i * -0.23}s` }} />
        ))}
      </span>
    </button>
  );
}

// Surat's clock. It shows hours and minutes, ticks on every whole second so the minute flips
// exactly on time (and resyncs when the tab comes back into view), and the colon blinks to show it's live.
const suratFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' });
function suratNow() {
  const parts = Object.fromEntries(suratFmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { h: parts.hour, m: parts.minute, odd: Number(parts.second) % 2 === 1 };
}
function useSuratTime() {
  const [time, setTime] = useState(suratNow);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      setTime(suratNow());
      id = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    const resync = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(id);
      tick();
    };
    tick();
    document.addEventListener('visibilitychange', resync);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', resync);
    };
  }, []);
  return time;
}

function Clock({ time }: { time: ReturnType<typeof suratNow> }) {
  return (
    // Digits in the sans: Pixelify's 5 reads as S, so 03:55 would print as "03 SS".
    <time className="pixel-num" aria-label={`${time.h}:${time.m}`}>
      {time.h}
      <span className={time.odd ? 'opacity-20 motion-reduce:opacity-100' : ''}>:</span>
      {time.m}
    </time>
  );
}

function LiveDot() {
  return (
    <span aria-hidden="true" className="relative flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full motion-reduce:animate-none bg-pink opacity-75" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-pink" />
    </span>
  );
}

// Home and every case page print the Contact section, so there "Contact" scrolls in place.
// Anywhere else (the 404), it goes home first and the router scrolls to it there.
const hasContact = (path: string) => {
  if (path === '/') return true;
  const m = path.match(/^\/work\/([\w-]+)$/);
  return !!(m && caseBySlug(m[1]));
};
const linksFor = (path: string) => [
  { href: '/#work', label: 'Work' },
  { href: '/#principles', label: 'How I decide' },
  { href: '/#log', label: 'Log' },
  { href: hasContact(path) ? '#contact' : '/#contact', label: 'Contact' },
];

// Each pill is a small paper sticker: a hairline edge, and a blue plate printed a hair out of register behind it.
// On hover the sticker turns pink and lifts, so the plate slides further out. Under a finger it is 44px tall.
const pill =
  'inline-flex h-10 items-center rounded-full bg-paper px-4 text-[15px] font-semibold text-ink shadow-[0_0_0_1.5px_rgba(20,30,112,0.13),3px_3px_0_0_#3049e0] transition-[background-color,box-shadow,translate] duration-300 [-webkit-tap-highlight-color:transparent] max-md:h-11 pointer-coarse:h-11 hover:-translate-x-px hover:-translate-y-px hover:bg-pink hover:text-ink hover:shadow-[0_0_0_1.5px_rgba(20,30,112,0.13),5px_5px_0_0_#3049e0] active:bg-pink';

// Fixed chrome stays clear of notches, rounded corners and the home indicator.
const safeTop = 'max(var(--edge),env(safe-area-inset-top))';

export default function Nav() {
  const time = useSuratTime();
  const links = linksFor(usePath());
  const [open, setOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  // Drops in just after the hero starts printing.
  useLayoutEffect(() => {
    if (window.__mmIntroDone || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let alive = true;
    const pills = bar.current!.querySelectorAll(':scope > a, :scope > nav > *, :scope > button');
    gsap.set(pills, { yPercent: -160 });
    introDone().then(() => {
      if (alive) gsap.to(pills, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.05, delay: 0.45 });
    });
    return () => {
      alive = false;
      gsap.killTweensOf(pills);
      gsap.set(pills, { clearProps: 'transform' });
    };
  }, []);

  // Reading down the page, the links lift out of the way so they never sit over text.
  // Any scroll back up, or reaching the top, drops them in again. The name stays.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Desktop: the links lift and the name stays. Phone: the name and Menu lift together.
    const items = () =>
      window.matchMedia('(min-width: 768px)').matches
        ? bar.current!.querySelectorAll(':scope > nav > *')
        : bar.current!.querySelectorAll(':scope > a, :scope > button');
    let hidden = false;
    let last = window.scrollY;
    const set = (hide: boolean) => {
      if (hide === hidden) return;
      hidden = hide;
      gsap.to(items(), {
        yPercent: hide ? -170 : 0,
        duration: hide ? 0.5 : 0.8,
        ease: hide ? 'power3.in' : 'expo.out',
        stagger: { each: 0.035, from: hide ? 'end' : 'start' },
        overwrite: 'auto',
      });
    };
    const onScroll = () => {
      const y = window.scrollY;
      const d = y - last;
      last = y;
      if (!window.__mmIntroDone || open) return;
      if (y < 160) set(false);
      else if (d > 6) set(true);
      else if (d < -6) set(false);
    };
    // Reaching for the top edge with the mouse brings them back too.
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.clientY < 84) set(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    // Keyboard users tabbing into the nav always get it back.
    const onFocus = () => set(false);
    bar.current!.addEventListener('focusin', onFocus);
    const el = bar.current!;
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointer);
      el.removeEventListener('focusin', onFocus);
    };
  }, [open]);

  /*
    The phone menu is a sheet laid over the page. While it is up the page
    underneath holds still, Escape or Close takes it away and hands focus back
    to the Menu button, and tabbing out of it (or widening past the phone
    layout) closes it rather than leaving it stranded over the page.
  */
  useEffect(() => {
    if (!open) return;
    const lenis = getLenis();
    const weStopped = !!lenis && !lenis.isStopped;
    if (weStopped) lenis.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const close = (refocus: boolean) => {
      setOpen(false);
      if (refocus) menuBtn.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
      }
    };
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget as Node | null;
      if (next && !bar.current?.contains(next)) close(false);
    };
    const wide = window.matchMedia('(min-width: 768px)');
    const onWide = () => wide.matches && close(false);
    document.addEventListener('keydown', onKey);
    const el = bar.current!;
    el.addEventListener('focusout', onFocusOut);
    wide.addEventListener('change', onWide);

    return () => {
      document.removeEventListener('keydown', onKey);
      el.removeEventListener('focusout', onFocusOut);
      wide.removeEventListener('change', onWide);
      document.body.style.overflow = prevOverflow;
      if (weStopped) lenis?.start();
    };
  }, [open]);

  // The sheet feeds in: the links print in line by line, like the hero copy.
  useLayoutEffect(() => {
    const el = sheet.current;
    if (!open || !el) return;
    // Keyboard users land on the first link; a finger never sees the ring. Before the
    // lines feed in: they only fade (opacity, never visibility), so they stay focusable.
    el.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
    const ctx = gsap.context(() => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.55, ease: REVEAL });
      gsap.fromTo(
        '[data-menu-line]',
        { yPercent: 60, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.7, ease: REVEAL, stagger: 0.05, delay: 0.08 },
      );
    }, el);
    return () => ctx.revert();
  }, [open]);

  const toggle = () => {
    play(open ? 'tap' : 'paper');
    setOpen((o) => !o);
  };

  return (
    <header
      ref={bar}
      // The bar is only as wide as the screen for layout; taps between the stickers fall through to the page.
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex items-start justify-between gap-4 p-[var(--edge)] pl-[max(var(--edge),env(safe-area-inset-left))] pr-[max(var(--edge),env(safe-area-inset-right))] pt-[max(var(--edge),env(safe-area-inset-top))] *:pointer-events-auto"
    >
      <a href="/" className={`${pill} display !text-[22px] !tracking-[-0.02em] !leading-none`} aria-label="Mit Makwana, back to top">
        Mit Makwana
      </a>

      <nav aria-label="Main" className="hidden items-center gap-2 md:flex">
        {links.map((l) => (
          <a key={l.href} href={l.href} className={pill}>
            {l.label}
          </a>
        ))}
        <a href={RESUME} target="_blank" rel="noopener noreferrer" className={`${pill} !bg-ink !text-paper shadow-[0_0_0_2px_#f1f0ec] hover:!bg-pink hover:!text-ink`}>
          Resume
        </a>
        <span className={`${pill} pixel !font-normal gap-2 max-lg:!hidden`} title="Local time in Surat, India">
          <LiveDot />
          <span>
            Surat <Clock time={time} />
          </span>
        </span>
      </nav>

      <button
        ref={menuBtn}
        type="button"
        className={`${pill} min-w-[5.5rem] justify-center md:hidden ${open ? '!bg-ink !text-paper' : ''}`}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={toggle}
      >
        {open ? 'Close' : 'Menu'}
      </button>

      {/*
        Phones: a full sheet of paper, the links set big in the display face with
        their numbers in the machine voice, and Surat's clock at the foot, where
        the desktop bar shows it. It sits behind the name and the Close button.
      */}
      <div
        ref={sheet}
        id="mobile-menu"
        hidden={!open}
        className="fixed inset-0 -z-10 flex flex-col overflow-y-auto overscroll-contain bg-paper pb-[max(24px,env(safe-area-inset-bottom))] pl-[max(var(--edge),env(safe-area-inset-left))] pr-[max(var(--edge),env(safe-area-inset-right))] md:hidden"
        style={{ paddingTop: `calc(${safeTop} + 76px)` }}
      >
        <nav aria-label="Main" onClick={() => setOpen(false)}>
          <ul className="border-t-2 border-ink/15">
            {links.map((l, i) => (
              <li key={l.href} className="overflow-hidden border-b-2 border-ink/15">
                <a
                  href={l.href}
                  data-menu-line=""
                  className="group flex min-h-16 items-center justify-between gap-4 py-3 [-webkit-tap-highlight-color:transparent]"
                >
                  <span className="display text-[clamp(48px,14vw,84px)] text-blue transition-[color,translate] duration-300 group-hover:translate-x-1 group-hover:text-pink group-active:translate-x-1 group-active:text-pink">
                    {l.label}
                  </span>
                  <span aria-hidden="true" className="pixel text-[15px] text-ink">
                    0{i + 1}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <div data-menu-line="" className="mt-6">
            <a href={RESUME} target="_blank" rel="noopener noreferrer" className={`${pill} !h-12 !bg-ink !px-5 !text-paper shadow-[0_0_0_2px_#f1f0ec] active:!bg-pink active:!text-ink`}>
              Resume (PDF)
            </a>
          </div>
        </nav>

        <p data-menu-line="" className="pixel mt-auto flex items-center gap-2 pt-10 text-[15px] text-ink" title="Local time in Surat, India">
          <LiveDot />
          <span>
            Surat, India <Clock time={time} />
          </span>
        </p>
      </div>
    </header>
  );
}
