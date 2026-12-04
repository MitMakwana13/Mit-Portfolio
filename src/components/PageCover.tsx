import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { navDir, setCover } from '../lib/router';
import { markPageReveal } from '../lib/intro';
import { takeFlipSource } from '../lib/handoff';
import { FEED, LIFT } from '../lib/motion';
import { cases } from '../cases';
import { play } from '../lib/sound';

/*
  The page transition is a print run. Two drums roll ink over the screen: a
  blue plate, then a pink one a beat behind, each laid down as a real halftone
  screen (blue at 15 degrees, pink at 75). The leading edge is ragged like a
  roller, the dots grow until they close up solid, and where the plates cross
  they overprint violet, by multiplication, never as a fill. The page swaps
  under the ink. On the way out the dots shrink back to nothing, the pink
  plate creeps into register and stops just short, the way a real pull does.

  If a project name was clicked, that word is lifted above the ink, rides
  through the page change, and lands as the new page's masthead.

  Without WebGL the two flat CSS plates below do the same job.
*/

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uDpr;
uniform float uHead;   // how far the ink has rolled in, 0..1.4 of the screen
uniform float uTail;   // how far the trailing edge has rolled off, -0.4..1.4
uniform float uDir;    // 1 rolls up from the bottom, -1 rolls down from the top
uniform float uReg;    // 0 out of register .. 1 settled
uniform float uSeed;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }

// How much ink one drum lays at this pixel, before screening.
float coverage(vec2 px, float lag){
  float y = px.y / uRes.y;
  if (uDir < 0.0) y = 1.0 - y;
  // A roller is never perfectly straight: a slow wave plus fine streaks along the feed.
  float rag = (fbm(vec2(px.x * 0.0032 / uDpr, uSeed)) - 0.5) * 0.14
            + (fbm(vec2(px.x * 0.04 / uDpr, uSeed + 9.0)) - 0.5) * 0.035;
  y += rag;
  float head = clamp((uHead - lag - y) / 0.28, 0.0, 1.0);
  float tail = clamp((y - (uTail - lag)) / 0.28, 0.0, 1.0);
  return head * tail;
}

// An AM halftone screen: round dots on a rotated grid, area proportional to coverage.
float screen(vec2 px, float cov, float ang, float cell){
  if (cov <= 0.002) return 0.0;
  if (cov >= 0.985) return 1.0;
  float c = cos(ang), s = sin(ang);
  vec2 g = mat2(c, -s, s, c) * px / cell;
  float d = length(fract(g) - 0.5);
  // A little roller texture: some dots take more ink than others.
  float r = sqrt(cov) * 0.7072 * (0.93 + 0.14 * hash(floor(g)));
  float aa = 0.9 / cell;
  return 1.0 - smoothstep(r - aa, r + aa, d);
}

void main(){
  vec2 px = gl_FragCoord.xy;
  float cell = 9.0 * uDpr;
  float b = screen(px, coverage(px, 0.0), 0.2618, cell);
  // The pink drum runs a beat behind and a few pixels out of register.
  vec2 off = (vec2(7.0, -5.0) * (1.0 - uReg) + vec2(1.5, -1.0)) * uDpr;
  // Pink never closes up solid: it stays a 60% screen, so the sheet reads as a print, not a fill.
  float p = screen(px + off, coverage(px + off, 0.09) * 0.6, 1.309, cell);
  vec3 blue = vec3(0.188, 0.286, 0.878);
  vec3 pink = vec3(1.0, 0.31, 0.639);
  float a = b + p - b * p;
  vec3 col = (blue * b * (1.0 - p) + pink * p * (1.0 - b) + blue * pink * b * p) / max(a, 0.0001);
  gl_FragColor = vec4(col * a, a);
}`;

type Printer = { draw: (u: { head: number; tail: number; reg: number }) => void; size: () => void; dir: (d: number) => void };

function makePrinter(canvas: HTMLCanvasElement): Printer | null {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const uRes = U('uRes'), uDpr = U('uDpr'), uHead = U('uHead'), uTail = U('uTail'), uDir = U('uDir'), uReg = U('uReg'), uSeed = U('uSeed');

  return {
    size: () => {
      // Phones draw the ink at 1x: a full-screen shader at 3x is more than their GPUs can turn in a frame.
      const dpr = Math.min(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches ? 1 : 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uDpr, dpr);
      // Every pull is a little different.
      gl.uniform1f(uSeed, Math.random() * 100);
    },
    dir: (d) => gl.uniform1f(uDir, d),
    draw: ({ head, tail, reg }) => {
      gl.uniform1f(uHead, head);
      gl.uniform1f(uTail, tail);
      gl.uniform1f(uReg, reg);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// What the slug line on the plate says while the page is being printed.
function slugFor(path: string) {
  const m = path.match(/^\/work\/([\w-]+)$/);
  const i = m ? cases.findIndex((c) => c.slug === m[1]) : -1;
  if (i >= 0) return `${cases[i].name}. Case study ${i + 1} of ${cases.length}.`;
  return path === '/' ? 'The front page.' : 'Misprint.';
}

export default function PageCover() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current!;
    const canvas = el.querySelector<HTMLCanvasElement>('canvas')!;
    const flat = el.querySelector<HTMLElement>('.pc-flat')!;
    const blue = el.querySelector<HTMLElement>('.pc-blue')!;
    const pink = el.querySelector<HTMLElement>('.pc-pink')!;
    const marks = el.querySelector<HTMLElement>('.pc-marks')!;
    const slug = el.querySelector<HTMLElement>('.pc-slug')!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.set([blue, pink], { yPercent: 100 });
    gsap.set(marks, { autoAlpha: 0 });

    // The printer is built once the page has settled (below), or on the first page change if that comes sooner.
    let printer: Printer | null | undefined;
    const st = { head: 0, tail: -0.45, reg: 0 };
    const draw = () => printer?.draw(st);
    let clone: HTMLElement | null = null;

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      printer = null;
    });

    // Build it while the reader is looking at the page, a few seconds after load, so the first
    // page change doesn't compile shaders in the middle of its own animation. One blank pull
    // through the hidden canvas warms the GPU pipeline too.
    let warmTimer = 0;
    if (!reduce) {
      const ric = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1));
      warmTimer = window.setTimeout(() => ric(() => {
        if (printer !== undefined) return;
        printer = makePrinter(canvas);
        printer?.size();
        draw();
      }, { timeout: 2000 }), 4000);
    }

    // Lift the clicked project name above the ink.
    const lift = (src: HTMLElement) => {
      const r = src.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight) return;
      const cs = getComputedStyle(src);
      const c = document.createElement('div');
      c.textContent = src.textContent;
      c.setAttribute('aria-hidden', 'true');
      Object.assign(c.style, {
        position: 'fixed',
        left: '0px',
        top: '0px',
        margin: '0',
        whiteSpace: 'nowrap',
        fontFamily: cs.fontFamily,
        fontWeight: cs.fontWeight,
        fontSize: cs.fontSize,
        fontStretch: cs.fontStretch,
        fontVariationSettings: cs.fontVariationSettings,
        letterSpacing: cs.letterSpacing,
        lineHeight: cs.lineHeight,
        color: '#f1f0ec',
        transformOrigin: '0 0',
        zIndex: '86',
        pointerEvents: 'none',
      });
      document.body.appendChild(c);
      gsap.set(c, { x: r.left, y: r.top });
      c.dataset.from = cs.fontSize;
      clone = c;
      document.documentElement.dataset.handoff = '1';
    };

    // Carry it to the new masthead as the ink lifts, then hand over to the real h1.
    const land = () => {
      const c = clone;
      clone = null;
      if (!c) return;
      const h1 = document.querySelector<HTMLElement>('main h1');
      const done = () => {
        c.remove();
        delete document.documentElement.dataset.handoff;
      };
      if (!h1) return gsap.to(c, { autoAlpha: 0, duration: 0.3, onComplete: done });
      const hr = h1.getBoundingClientRect();
      const hs = getComputedStyle(h1);
      const lh = parseFloat(hs.lineHeight) || parseFloat(hs.fontSize);
      // A title that wraps on this screen can't be one flying word: let it reveal normally.
      if (hr.height > lh * 1.5) {
        delete document.documentElement.dataset.handoff;
        gsap.set('.cs-char', { yPercent: 110 });
        gsap.to('.cs-char', { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.03, delay: 0.2 });
        return gsap.to(c, { autoAlpha: 0, duration: 0.25, onComplete: () => c.remove() });
      }
      const from = parseFloat(c.dataset.from ?? '16');
      const to = parseFloat(hs.fontSize);
      // Re-set the word at the destination size and scale it down, so it stays sharp as it grows.
      c.style.fontSize = `${to}px`;
      gsap.set(c, { scale: from / to });
      // Hide the real title with opacity, not visibility: a visibility:hidden element drops
      // focus, and the router has just put keyboard focus on this h1.
      gsap.set(h1, { opacity: 0 });
      gsap.to(c, {
        x: hr.left,
        y: hr.top,
        scale: 1,
        color: '#3049e0',
        duration: 0.85,
        ease: 'power3.inOut',
        onComplete: () => {
          gsap.set(h1, { clearProps: 'opacity' });
          // Belt and braces: if focus fell to the body during the flight, put it back on the title.
          if (!document.activeElement || document.activeElement === document.body) h1.focus({ preventScroll: true });
          // It lands like a real pull: the pink plate a hair out, settling.
          gsap.fromTo(h1, { textShadow: '7px -5px 0 rgba(255,79,163,1)' }, { textShadow: '1.5px -1px 0 rgba(255,79,163,0)', duration: 0.6, ease: LIFT, clearProps: 'textShadow' });
          play('stamp');
          done();
        },
      });
    };

    const runFlat = (dir: 'in' | 'out', resolve: () => void) => {
      flat.style.visibility = 'visible';
      const tl = gsap.timeline({ defaults: { ease: 'expo.inOut', duration: dir === 'in' ? 0.6 : 0.65 }, onComplete: resolve });
      if (dir === 'in') tl.fromTo(blue, { yPercent: 100 }, { yPercent: 0 }, 0).fromTo(pink, { yPercent: 100 }, { yPercent: 0 }, 0.08);
      else {
        tl.to(blue, { yPercent: -100 }, 0.05).to(pink, { yPercent: -100 }, 0.14);
        tl.call(markPageReveal, [], 0.4);
      }
    };

    setCover({
      in: (to) =>
        new Promise((resolve) => {
          const src = takeFlipSource();
          if (reduce) return resolve();
          if (src) lift(src);
          el.style.visibility = 'visible';
          slug.textContent = slugFor(to);
          play('passIn');
          if (printer === undefined) printer = makePrinter(canvas);
          if (!printer) {
            canvas.style.display = 'none';
            return runFlat('in', () => {
              gsap.to(marks, { autoAlpha: 1, duration: 0.15 });
              resolve();
            });
          }
          printer.size();
          printer.dir(navDir);
          Object.assign(st, { head: 0, tail: -0.45, reg: 0 });
          gsap
            .timeline({ onUpdate: draw, onComplete: () => resolve() })
            .to(st, { head: 1.5, duration: 0.58, ease: FEED })
            // The plate holds for a beat with its marks showing, like a sheet on the tray.
            .to(marks, { autoAlpha: 1, duration: 0.12, ease: 'steps(2)' }, 0.42)
            .to({}, { duration: 0.14 });
        }),
      out: () =>
        new Promise((resolve) => {
          const done = () => {
            el.style.visibility = 'hidden';
            flat.style.visibility = 'hidden';
            gsap.set([blue, pink], { yPercent: 100 });
            gsap.set(marks, { autoAlpha: 0 });
            resolve();
          };
          if (reduce) return done();
          play('passOut');
          land();
          gsap.to(marks, { autoAlpha: 0, duration: 0.12, ease: 'steps(2)' });
          if (!printer) return runFlat('out', done);
          let revealed = false;
          gsap
            .timeline({
              onUpdate: () => {
                draw();
                // Most of the screen is clear: let the new page start its entrance.
                if (!revealed && st.tail > 0.72) {
                  revealed = true;
                  markPageReveal();
                }
              },
              onComplete: () => {
                st.head = 0;
                draw();
                done();
              },
            })
            .to(st, { tail: 1.55, duration: 0.7, ease: FEED }, 0)
            .to(st, { reg: 1, duration: 0.38, ease: LIFT }, 0);
          window.setTimeout(() => play('drum'), 130);
        }),
    });
    return () => {
      window.clearTimeout(warmTimer);
      setCover(null);
    };
  }, []);

  return (
    <div ref={root} className="pointer-events-none fixed inset-0 z-[85] overflow-hidden" style={{ visibility: 'hidden' }} aria-hidden="true">
      <canvas className="absolute inset-0 h-full w-full" />
      <div className="pc-flat absolute inset-0" style={{ visibility: 'hidden' }}>
        <div className="pc-blue absolute inset-0 bg-blue" />
        <div className="pc-pink absolute inset-0 bg-pink mix-blend-multiply" />
      </div>
      {/* Trim marks and the slug line, printed on the plate while the page swaps. */}
      <div className="pc-marks absolute inset-[clamp(16px,3vw,48px)] text-paper">
        {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'bottom-0 left-0 border-b border-l', 'bottom-0 right-0 border-b border-r'].map((c) => (
          <span key={c} className={`absolute h-6 w-6 border-paper/90 ${c}`} />
        ))}
        <p className="pc-slug pixel absolute bottom-8 left-8 text-[15px]" />
        <p className="pixel absolute bottom-8 right-8 text-[15px] opacity-80">Blue + pink</p>
      </div>
    </div>
  );
}
