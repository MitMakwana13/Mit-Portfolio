import { useSyncExternalStore } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getLenis } from './lenis';
import { setFlipSource } from './handoff';
import { markPageReveal } from './intro';

/*
  A very small pushState router. Two kinds of page: "/" and "/work/:slug".
  Every page change runs through the plate transition: the plates cover the
  screen, the page swaps underneath, scroll resets, then the plates lift.
*/

type Cover = { in: (to: string) => Promise<void>; out: () => Promise<void> };
type Job = [string, () => void, number | null, string];

let path = normalise(location.pathname);
const listeners = new Set<() => void>();
let cover: Cover | null = null;
let busy = false;
// A navigation asked for mid-transition waits here rather than being dropped,
// so Back pressed while the plates are down still brings the page in line with the URL.
let pending: Job | null = null;
// 1 going forward, -1 going back: the drums feed the other way on Back.
export let navDir = 1;
let idx = typeof history !== 'undefined' && typeof history.state?.idx === 'number' ? history.state.idx : 0;

function normalise(p: string) {
  return p.length > 1 ? p.replace(/\/+$/, '') : p;
}

export function setCover(c: Cover | null) {
  cover = c;
}

export function usePath() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => path,
  );
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export function scrollToHash(hash: string, immediate = false) {
  const lenis = getLenis();
  const el = hash === '#top' || !hash ? null : document.querySelector(hash);
  if (hash && hash !== '#top' && !el) return false;
  if (lenis) lenis.scrollTo((el as HTMLElement) ?? 0, { immediate, force: true, duration: 1.4 });
  else if (el) el.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth' });
  else window.scrollTo({ top: 0, behavior: immediate ? 'auto' : 'smooth' });
  return true;
}

function setScroll(y: number) {
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
}

async function swap(nextPath: string, apply: () => void, restoreY: number | null, hash: string) {
  if (busy) {
    pending = [nextPath, apply, restoreY, hash];
    return;
  }
  busy = true;
  const root = document.documentElement;
  root.dataset.routing = '1';
  getLenis()?.stop();
  if (cover) await cover.in(nextPath);
  apply();
  const from = path;
  path = nextPath;
  listeners.forEach((l) => l());
  // Let React commit and the new page lay out before measuring anything.
  await frame();
  await frame();
  ScrollTrigger.refresh();
  // Lenis still holds the old page's height; measure the new one or a deep target gets clamped.
  getLenis()?.resize();
  if (restoreY !== null) setScroll(restoreY);
  else if (!hash || hash === '#top' || !scrollToHash(hash, true)) setScroll(0);
  ScrollTrigger.update();
  getLenis()?.start();
  // Back and Forward restore the old scroll position: focus follows the reader there.
  announce(restoreY !== null ? from : null);
  if (cover) await cover.out();
  delete root.dataset.routing;
  markPageReveal();
  busy = false;
  if (pending) {
    const job = pending;
    pending = null;
    // The URL may already say where we are; only swap if the page disagrees.
    if (job[0] !== path || job[3]) void swap(...job);
  }
}

const inView = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

// Keyboard and screen-reader users land on the new page's title, and hear its name.
// On Back or Forward (`from` is the page being left) the scroll is restored to where
// the reader was, so focus goes back to the link they followed, or to something on
// screen, never to a title a few thousand pixels away.
function announce(from: string | null) {
  const main = document.getElementById('main');
  const h1 = main?.querySelector<HTMLElement>('h1') ?? null;
  if (h1 && !h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
  let target: HTMLElement | null = h1;
  if (from !== null && main) {
    const back = [...main.querySelectorAll<HTMLAnchorElement>('a[href]')].filter((a) => {
      if (a.target === '_blank') return false;
      const u = new URL(a.href, location.href);
      return u.origin === location.origin && normalise(u.pathname) === from;
    });
    target =
      back.find(inView) ??
      (h1 && inView(h1) ? h1 : null) ??
      [...main.querySelectorAll<HTMLElement>(FOCUSABLE)].find(inView) ??
      back[0] ??
      h1;
  }
  target?.focus({ preventScroll: true });
  const live = document.getElementById('route-announcer');
  if (live) live.textContent = document.title;
}

export function navigate(href: string) {
  const url = new URL(href, location.href);
  const next = normalise(url.pathname);
  if (next === path) {
    if (url.hash) {
      scrollToHash(url.hash);
      // A target that can take focus (the skip link's <main tabindex=-1>) gets it, so the
      // next Tab starts inside it, as a native fragment jump would.
      const target = url.hash.length > 1 ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
      if (target?.hasAttribute('tabindex')) target.focus({ preventScroll: true });
      // Skipping to the content is not a place worth putting in the address bar.
      if (url.hash !== '#main') history.replaceState(history.state, '', url.hash === '#top' ? url.pathname : url.pathname + url.hash);
    } else scrollToHash('#top');
    return;
  }
  // Remember where we were, so Back lands on the same spot.
  history.replaceState({ ...(history.state ?? {}), y: window.scrollY }, '');
  navDir = 1;
  void swap(
    next,
    () => {
      idx += 1;
      history.pushState({ y: 0, idx }, '', url.pathname + url.hash);
    },
    null,
    url.hash,
  );
}

export function startRouter() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (typeof history.state?.idx !== 'number') history.replaceState({ ...(history.state ?? {}), idx }, '');

  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest('a');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const href = a.getAttribute('href');
    if (!href) return;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return;
    if (/\.[a-z0-9]+$/i.test(url.pathname)) return; // files such as the resume PDF
    e.preventDefault();
    setFlipSource(a.querySelector<HTMLElement>('[data-flip-title]'));
    navigate(url.href);
  };

  const onPop = (e: PopStateEvent) => {
    const next = normalise(location.pathname);
    const y = typeof e.state?.y === 'number' ? e.state.y : 0;
    const to = typeof e.state?.idx === 'number' ? e.state.idx : 0;
    navDir = to < idx ? -1 : 1;
    idx = to;
    if (next === path) {
      if (location.hash) scrollToHash(location.hash);
      return;
    }
    setFlipSource(null);
    void swap(next, () => undefined, y, location.hash);
  };

  document.addEventListener('click', onClick);
  window.addEventListener('popstate', onPop);
  return () => {
    document.removeEventListener('click', onClick);
    window.removeEventListener('popstate', onPop);
  };
}
