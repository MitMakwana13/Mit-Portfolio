/*
  Bricolage's condensed cut comes from its width axis. If an engine ignores the
  axis, the display type renders at normal width while keeping its tight
  negative tracking, and the letters collide. Measure once the font is in, and
  flag the page so CSS can loosen the tracking instead.
*/
export function checkWidthAxis() {
  const probe = (stretch: string) => {
    const s = document.createElement('span');
    s.textContent = 'Makwana Makwana';
    s.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:800 100px "Bricolage Grotesque Variable";font-stretch:${stretch};font-variation-settings:"wdth" ${parseInt(stretch)}`;
    document.body.appendChild(s);
    const w = s.getBoundingClientRect().width;
    s.remove();
    return w;
  };
  const run = () => {
    const narrow = probe('75%');
    const wide = probe('100%');
    document.documentElement.classList.toggle('no-wdth', narrow > wide * 0.95);
  };
  if (!document.fonts?.load) return;
  document.fonts.load('800 100px "Bricolage Grotesque Variable"').then(run, () => undefined);
}
