/*
  Touch, felt as well as seen. A tap of the phone's motor when a print or a
  sticker comes off the paper, and a firmer one when it lands. No-op where the
  browser has no vibration (iOS Safari, desktops) and under reduced motion.

  Also home to the one touch gesture the site uses for picking things up:
  press and hold. Until the hold succeeds the finger belongs to the page, so a
  swipe that starts on a print still scrolls.
*/

export const PICK = 8;
export const DROP = 12;
export const SNAP = [6, 40, 10];

const calm = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

export function buzz(pattern: number | number[]) {
  if (calm?.matches) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* blocked until the page has had a gesture: stay quiet */
  }
}

type Hold = {
  // The hold succeeded: the piece is in the hand, at this finger position.
  pick: (x: number, y: number) => void;
  // The finger moved while holding the piece. The page is not scrolling.
  move: (x: number, y: number) => void;
  // Let go. Velocity in px per ms, from the last few moves.
  drop: (vx: number, vy: number) => void;
};

/*
  Press and hold on `el` to pick it up, then drag. The element should carry
  `touch-action: pan-y pinch-zoom` so the page keeps its vertical scroll.
  Nothing is prevented until the hold succeeds; after that touchmove is
  cancelled so the page stays still under the finger. Returns a cleanup.
*/
export function holdToPick(el: HTMLElement, h: Hold, { delay = 280, slop = 10 } = {}) {
  let id: number | null = null;
  let timer = 0;
  let held = false;
  let sx = 0;
  let sy = 0;
  let x = 0;
  let y = 0;
  // Recent finger positions, for the speed of the throw on release.
  let trail: { x: number; y: number; t: number }[] = [];

  const find = (list: TouchList) => {
    for (let i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i];
    return null;
  };

  const reset = () => {
    window.clearTimeout(timer);
    id = null;
    held = false;
  };

  const start = (e: TouchEvent) => {
    // A second finger means pinch or a two-finger scroll: never a pick-up.
    if (e.touches.length > 1) {
      if (!held) reset();
      return;
    }
    if (id !== null) return;
    const t = e.changedTouches[0];
    id = t.identifier;
    sx = x = t.clientX;
    sy = y = t.clientY;
    trail = [];
    timer = window.setTimeout(() => {
      held = true;
      buzz(PICK);
      h.pick(x, y);
    }, delay);
  };

  const move = (e: TouchEvent) => {
    if (id === null) return;
    const t = find(e.changedTouches);
    if (!t) return;
    x = t.clientX;
    y = t.clientY;
    if (!held) {
      // Moved before the hold finished: this is a scroll, let the page have it.
      if (Math.abs(x - sx) + Math.abs(y - sy) > slop) reset();
      return;
    }
    if (e.cancelable) e.preventDefault();
    const now = performance.now();
    trail.push({ x, y, t: now });
    while (trail.length > 2 && now - trail[0].t > 100) trail.shift();
    h.move(x, y);
  };

  const end = (e: TouchEvent) => {
    if (id === null || !find(e.changedTouches)) return;
    const wasHeld = held;
    reset();
    if (!wasHeld) return;
    // Only a recent move counts as a throw; a finger that rested before lifting drops straight down.
    const a = trail[0];
    const b = trail[trail.length - 1];
    const fresh = a && b !== a && performance.now() - b.t < 80;
    const span = fresh ? Math.max(8, b.t - a.t) : 1;
    buzz(DROP);
    h.drop(fresh ? (b.x - a.x) / span : 0, fresh ? (b.y - a.y) / span : 0);
  };

  // Android opens an image menu on a long press. Once the hold has started, it is ours.
  const menu = (e: Event) => {
    if (id !== null || held) e.preventDefault();
  };
  // Lost focus mid-drag (app switch, notification): put the piece down.
  const blur = () => {
    if (!held) return reset();
    reset();
    h.drop(0, 0);
  };

  el.addEventListener('touchstart', start, { passive: true });
  el.addEventListener('touchmove', move, { passive: false });
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
  el.addEventListener('contextmenu', menu);
  window.addEventListener('blur', blur);
  return () => {
    const wasHeld = held;
    reset();
    el.removeEventListener('touchstart', start);
    el.removeEventListener('touchmove', move);
    el.removeEventListener('touchend', end);
    el.removeEventListener('touchcancel', end);
    el.removeEventListener('contextmenu', menu);
    window.removeEventListener('blur', blur);
    if (wasHeld) h.drop(0, 0);
  };
}
