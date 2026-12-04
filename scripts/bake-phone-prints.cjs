/*
  Bakes the two plates of each work print for phones into public/work/phone.

  On phones every work row carries its own print: a pink plate (the screenshot in
  grey, contrast and brightness up, pink screened over it) and a blue plate (the
  screenshot through the #riso or #riso-dark SVG filter). Running those filters
  live on a phone repaints them on every tile while the list flies past, so the
  phone print loads these pre-printed copies instead. Desktop keeps the live filters.

  Re-run after adding or changing a screenshot in public/work:
    npm run build && npx vite preview --port 4173      (in one terminal)
    npx -y -p playwright node scripts/bake-phone-prints.cjs
*/
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'public/work/phone');
const SITE = process.env.SITE ?? 'http://localhost:4173/';
// The 1440 x 900 screenshots show about 392 CSS px wide in a 390 px phone's print; 1200 px keeps
// them sharp at 3x on the larger phones. The pink plate's offset is in CSS px, so it is scaled too.
const W = 1200;
const H = 750;
const DISPLAY_W = 392;
// Same as the live pink plate's grayscale contrast-150 brightness-110 (and invert on dark prints).
const PINK_FILTER = 'brightness(1.1) contrast(1.5) grayscale(1)';
const PINK = '#ff4fa3';

// Every work entry with a screenshot, and whether it prints as a knockout (dark) print.
const data = fs.readFileSync(path.join(ROOT, 'src/data.ts'), 'utf8');
const items = [...data.matchAll(/\{[^{}]*?image: '([^']+)'[^{}]*?\}/g)].map((m) => ({ src: m[1], dark: /dark: true/.test(m[0]) }));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(SITE, { waitUntil: 'networkidle' });
  const baked = await page.evaluate(
    async ({ items, W, H, k, PINK_FILTER, PINK }) => {
      // Copies of the site's own filters, with the pink drum's offset scaled to baked pixels.
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.style.position = 'absolute';
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      svg.appendChild(defs);
      for (const id of ['riso', 'riso-dark']) {
        const f = document.getElementById(id).cloneNode(true);
        f.id = `${id}-bake`;
        f.querySelectorAll('feOffset').forEach((o) => {
          o.setAttribute('dx', String(+o.getAttribute('dx') * k));
          o.setAttribute('dy', String(+o.getAttribute('dy') * k));
        });
        defs.appendChild(f);
      }
      document.body.appendChild(svg);

      const encode = async (draw) => {
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        draw(c.getContext('2d'));
        const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.82));
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
      };

      const out = [];
      for (const { src, dark } of items) {
        const img = new Image();
        img.src = src;
        await img.decode();
        const blue = await encode((x) => {
          x.filter = `url(#${dark ? 'riso-dark' : 'riso'}-bake)`;
          x.drawImage(img, 0, 0, W, H);
        });
        const pink = await encode((x) => {
          x.filter = dark ? `${PINK_FILTER} invert(1)` : PINK_FILTER;
          x.drawImage(img, 0, 0, W, H);
          x.filter = 'none';
          x.globalCompositeOperation = 'screen';
          x.fillStyle = PINK;
          x.fillRect(0, 0, W, H);
        });
        out.push({ name: src.split('/').pop().replace(/\.\w+$/, ''), blue, pink });
      }
      return out;
    },
    { items, W, H, k: W / DISPLAY_W, PINK_FILTER, PINK },
  );
  for (const { name, blue, pink } of baked) {
    for (const [plate, b64] of [['blue', blue], ['pink', pink]]) {
      const file = path.join(OUT, `${name}-${plate}.webp`);
      fs.writeFileSync(file, Buffer.from(b64, 'base64'));
      console.log(path.relative(ROOT, file), fs.statSync(file).size);
    }
  }
  await browser.close();
})();
