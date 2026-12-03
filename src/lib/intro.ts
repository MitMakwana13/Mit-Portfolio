// A tiny signal so the hero can wait until the loader has lifted.
declare global {
  interface Window {
    __mmIntroDone?: boolean;
  }
}

export function introDone(): Promise<void> {
  if (window.__mmIntroDone) return Promise.resolve();
  return new Promise((resolve) => window.addEventListener('mm:intro-done', () => resolve(), { once: true }));
}

export function markIntroDone() {
  window.__mmIntroDone = true;
  window.dispatchEvent(new Event('mm:intro-done'));
}

/*
  When the page under the plates is actually visible. On first load that is
  when the loader lifts; after a route change it is when the cover's exit
  pass has cleared the top half of the screen. Reveals wait for this, so
  nothing animates behind the ink where nobody can see it.
*/
let revealAt = 0;
export function markPageReveal() {
  revealAt = performance.now();
  window.dispatchEvent(new Event('mm:page-reveal'));
}
export function pageReveal(): Promise<void> {
  if (!window.__mmIntroDone) return introDone();
  // A page that mounts during a route change waits for the plates.
  if (document.documentElement.dataset.routing === '1') {
    return new Promise((resolve) => window.addEventListener('mm:page-reveal', () => resolve(), { once: true }));
  }
  void revealAt;
  return Promise.resolve();
}
