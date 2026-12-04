/*
  Tearing a page down under the page-change plates.

  ctx.revert() puts back every inline style its animations touched, element by
  element, with a style read for each. That is right when a component stays on
  screen, and pure waste when the router is swapping the whole page out from
  under the cover: those elements are about to be thrown away. On a phone that
  restoring was about a second of the swap. While a page change is running,
  the context's own cleanups (listeners, observers, timers) still run, and its
  animations and ScrollTriggers are killed where they stand.
*/
type Cleanup = (revert: boolean, ctx: unknown) => void;
type Internals = { _r?: Cleanup[]; data?: unknown[]; contexts?: Internals[] };
type Revertible = { revert(): void; kill(revert?: boolean): void };

export const leaving = () => document.documentElement.dataset.routing === '1';

// A context's cleanup functions, nested matchMedia included. These are GSAP internals,
// so if they ever change shape, fall back to a full revert rather than leak a listener.
function cleanups(c: Internals, out: Array<() => void>): boolean {
  if (c.contexts) return c.contexts.every((x) => cleanups(x, out));
  if (!Array.isArray(c._r) || !Array.isArray(c.data)) return false;
  for (const d of c.data) {
    const x = d as Internals;
    if (x && typeof x === 'object' && (x.contexts || x._r) && !cleanups(x, out)) return false;
  }
  c._r.forEach((f) => out.push(() => f(false, c)));
  return true;
}

export function drop(ctx: Revertible | null | undefined) {
  if (!ctx) return;
  if (!leaving()) return ctx.revert();
  const out: Array<() => void> = [];
  if (!cleanups(ctx as unknown as Internals, out)) return ctx.revert();
  out.forEach((f) => f());
  ctx.kill(false);
}
