import { useEffect, useRef, useState } from 'react';
import { play } from '../lib/sound';
import { introDone } from '../lib/intro';

/*
  The hero is a live two-drum risograph print.
  Blue drum: the name. Pink drum: an ink blob that follows the cursor,
  a slow ambient blob, a misregistered ghost of the name when you move fast,
  and drops of ink wherever you click. Each plate is screened into round
  halftone dots at its own angle (blue 15, pink 75 degrees, like the photos
  and posters further down) and multiplied onto paper, so overlaps turn
  violet like real overprinting.
*/

const VERT = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uLag;
uniform vec2 uVel;
uniform float uIntro;
uniform float uHover;
uniform sampler2D uText;
uniform vec3 uSplat[8];
uniform vec3 uPaper;
uniform vec3 uBlue;
uniform vec3 uPink;
uniform float uCell;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
// Amplitude-modulated halftone: a rotated grid of round dots whose size carries the tone.
float screen(vec2 px, float v, float ang, float cell){
  float s = sin(ang), c = cos(ang);
  vec2 g = mat2(c, -s, s, c) * px / cell;
  float d = length(fract(g) - 0.5);
  float aa = 1.0 / cell;
  float rad = sqrt(clamp(v, 0.0, 1.0)) * (0.7072 + aa);
  // No ink, no dot: without this guard every empty cell would print a faint half-dot.
  return (1.0 - smoothstep(rad - aa, rad + aa, d)) * smoothstep(0.004, 0.03, v);
}

float textAt(vec2 uv){ return texture2D(uText, vec2(uv.x, 1.0 - uv.y)).r; }

void main(){
  vec2 px = gl_FragCoord.xy;
  vec2 uv = px / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTime;

  // ---- blue drum ----------------------------------------------------------
  float edge = fbm(p * 3.0 + 4.0) * 0.35;
  float reveal = 1.0 - smoothstep(uIntro * 1.45 - 0.35, uIntro * 1.45 - 0.05, uv.x * 0.8 + edge);
  float blue = textAt(uv) * reveal;
  float cloud = fbm(p * 1.3 + vec2(t * 0.018, -t * 0.012));
  blue = max(blue, smoothstep(0.7, 0.95, cloud) * 0.1 * reveal);

  // ---- pink drum (slides into register during the intro) -------------------
  vec2 q = p + vec2(0.05, -0.035) * (1.0 - uIntro);
  float wob = fbm(q * 2.4 + t * 0.12) * 0.16;

  vec2 m = vec2(uLag.x * asp, uLag.y);
  float r = 0.2 * uHover * min(asp * 1.1, 1.0);
  float blob = smoothstep(r + wob, r * 0.15 + wob, length(q - m)) * uHover;

  vec2 c2 = vec2(asp * 0.84 + sin(t * 0.13) * 0.05 * asp, 0.3 + cos(t * 0.11) * 0.06);
  float k2 = min(asp * 1.1, 1.0);
  float amb = smoothstep(0.3 * k2 + wob, 0.04 + wob, length(q - c2)) * 0.85;

  vec2 off = clamp(uVel * 0.035, vec2(-0.03), vec2(0.03));
  float ghost = textAt(uv - off) * min(length(uVel) * 0.5, 0.5);

  float pink = max(max(blob, amb), ghost);

  for (int i = 0; i < 8; i++) {
    vec3 s = uSplat[i];
    if (s.z >= 0.0) {
      float age = max(t - s.z, 0.0);
      float rad = 0.03 + 0.15 * (1.0 - exp(-age * 4.0));
      float dd = length(q - vec2(s.x * asp, s.y)) + (fbm(q * 7.0 + float(i) * 3.1) - 0.5) * 0.09;
      pink = max(pink, smoothstep(rad, rad * 0.55, dd) * exp(-age * 0.28));
    }
  }
  pink *= smoothstep(0.0, 0.35, uIntro);

  // ---- screen and print ----------------------------------------------------
  float B = screen(px, blue, 0.2618, uCell);
  float P = screen(px + vec2(2.0, 1.0), pink, 1.309, uCell);
  vec3 col = uPaper;
  col *= mix(vec3(1.0), uBlue, B);
  col *= mix(vec3(1.0), uPink, P);
  gl_FragColor = vec4(col, 1.0);
}
`;

const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// Canvas pixels per CSS pixel, and the halftone cell size in canvas pixels.
const RES = 1;
// Phones: the ink is drawn at half resolution (the halftone dots stay the same size), at most
// 30 times a second, and holds still while the page is being scrolled, so scrolling gets the GPU.
const LITE = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
const LITE_RES = 0.5;
const DOT = 6;

function drawName(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  const family = '"Bricolage Grotesque Variable", "Arial Narrow", sans-serif';
  // Canvas fontStretch is missing in some engines (Safari before 17, Firefox before 116).
  // There, draw the normal width and squeeze it horizontally to the condensed proportion.
  // Chromium exposes ctx.fontStretch but still draws a variable font's wdth axis at 100,
  // so don't trust the property: measure. If 'condensed' comes out barely narrower than
  // normal, draw normal width and squeeze it to the condensed proportion ourselves.
  const probe = (stretch: string) => {
    ctx.font = `800 100px ${family}`;
    if ('fontStretch' in ctx) (ctx as unknown as { fontStretch: string }).fontStretch = stretch;
    return ctx.measureText('MMMM').width;
  };
  const stretchOk = 'fontStretch' in ctx && probe('condensed') < probe('normal') * 0.9;
  if ('fontStretch' in ctx) (ctx as unknown as { fontStretch: string }).fontStretch = 'normal';
  const squeeze = stretchOk ? 1 : 0.76;
  const setFont = (size: number) => {
    ctx.font = `800 ${size}px ${family}`;
    if (stretchOk) (ctx as unknown as { fontStretch: string }).fontStretch = 'condensed';
  };
  const portrait = w / h < 0.9;
  const margin = Math.max(16, w * 0.022);
  const lines = portrait ? ['Mit', 'Makwana'] : ['Mit Makwana'];
  setFont(100);
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width)) * squeeze;
  const size = ((w - margin * 2) / widest) * 100 * 0.995;
  setFont(size);
  ctx.textBaseline = 'alphabetic';
  const lineH = size * 0.84;
  const bottom = h - (portrait ? h * 0.06 : h * 0.045) - size * 0.04;
  lines.forEach((line, i) => {
    const y = bottom - (lines.length - 1 - i) * lineH;
    const metrics = ctx.measureText(line);
    // Pull the first glyph to the margin regardless of its side bearing.
    const x = margin - (metrics.actualBoundingBoxLeft < 0 ? metrics.actualBoundingBoxLeft : 0) * squeeze;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(squeeze, 1);
    ctx.fillText(line, 0, 0);
    ctx.restore();
  });
}

export default function InkHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [glOk, setGlOk] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl || gl.isContextLost()) {
      setGlOk(false);
      return;
    }

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    } catch (e) {
      console.warn('Ink hero falls back to static type:', e);
      setGlOk(false);
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const U = (n: string) => gl.getUniformLocation(prog, n);
    const uCell = U('uCell');
    const uRes = U('uRes'), uTime = U('uTime'), uLag = U('uLag'), uVel = U('uVel');
    const uIntro = U('uIntro'), uHover = U('uHover'), uSplat = U('uSplat[0]');
    // The canvas multiplies onto the real page, so its own 'paper' is white: the sheet's mottle shows through.
    gl.uniform3fv(U('uPaper'), hex('#ffffff'));
    gl.uniform3fv(U('uBlue'), hex('#3049e0'));
    gl.uniform3fv(U('uPink'), hex('#ff4fa3'));
    gl.uniform1i(U('uText'), 0);

    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const textCanvas = document.createElement('canvas');
    const tctx = textCanvas.getContext('2d')!;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cssW = 0, cssH = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      cssW = rect.width;
      cssH = rect.height;
      const res = LITE ? LITE_RES : RES;
      canvas.width = Math.max(1, Math.round(cssW * res));
      canvas.height = Math.max(1, Math.round(cssH * res));
      gl.uniform1f(uCell, DOT * res);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      const scale = Math.min(2, window.devicePixelRatio || 1);
      textCanvas.width = Math.round(cssW * scale * 0.75);
      textCanvas.height = Math.round(cssH * scale * 0.75);
      drawName(tctx, textCanvas.width, textCanvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, textCanvas);
    };

    // Pointer state, in uv space with y up.
    const mouse = { x: 0.5, y: 0.5 };
    const lag = { x: 0.5, y: 0.5 };
    const vel = { x: 0, y: 0 };
    let hover = 0;
    let hoverTarget = 0;
    const splats = new Float32Array(24).fill(-1);
    let splatIdx = 0;
    let start = performance.now();
    let introStart = Infinity; // set once the loader has lifted and the face is in
    let intro = reduce ? 1 : 0;

    const toUv = (e: { clientX: number; clientY: number }) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
    };
    const drop = (e: { clientX: number; clientY: number }) => {
      const p = toUv(e);
      const t = (performance.now() - start) / 1000;
      splats.set([p.x, p.y, t], splatIdx * 3);
      splatIdx = (splatIdx + 1) % 8;
      play('squish');
      kick();
    };
    const onControl = (t: EventTarget | null) => t instanceof Element && !!t.closest('a,button');
    const host = canvas.parentElement!;

    // Mouse and pen: the blob follows the pointer, a press drops ink.
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const p = toUv(e);
      mouse.x = p.x;
      mouse.y = p.y;
      hoverTarget = 1;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') hoverTarget = 0;
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || onControl(e.target)) return;
      drop(e);
    };

    /*
      A finger: the ink gathers under it on contact and is dragged along with it.
      Touch events keep arriving while the browser scrolls the page, so a vertical
      swipe smears the ink up the sheet as it leaves, and a sideways drag (the hero
      is touch-action: pan-y) pushes it around in place. A tap, not a touchdown,
      drops ink, so starting a scroll never prints by accident.
    */
    let touch: { id: number; x: number; y: number; t: number; moved: boolean } | null = null;
    const findTouch = (list: TouchList) => {
      if (!touch) return null;
      for (let i = 0; i < list.length; i++) if (list[i].identifier === touch.id) return list[i];
      return null;
    };
    const onTouchStart = (e: TouchEvent) => {
      if (touch || onControl(e.target)) return;
      const f = e.changedTouches[0];
      touch = { id: f.identifier, x: f.clientX, y: f.clientY, t: performance.now(), moved: false };
      const p = toUv(f);
      // Land where the finger lands, rather than sweeping in from the last spot.
      mouse.x = lag.x = p.x;
      mouse.y = lag.y = p.y;
      hoverTarget = 0.75;
      kick();
    };
    const onTouchMove = (e: TouchEvent) => {
      const f = findTouch(e.changedTouches);
      if (!f || !touch) return;
      if (Math.hypot(f.clientX - touch.x, f.clientY - touch.y) > 10) touch.moved = true;
      const p = toUv(f);
      mouse.x = p.x;
      mouse.y = p.y;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const f = findTouch(e.changedTouches);
      if (!f || !touch) return;
      const tap = e.type === 'touchend' && !touch.moved && performance.now() - touch.t < 500;
      touch = null;
      hoverTarget = 0;
      if (tap) drop(f);
    };

    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('touchstart', onTouchStart, { passive: true });
    // Window, not the hero: the finger may scroll the hero away and still be dragging.
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });

    let raf = 0;
    let visible = true;
    let last = performance.now();
    let lastDraw = 0;
    let scrolling = false;
    let scrollTimer = 0;
    const frame = (now: number) => {
      raf = 0;
      if (LITE) {
        // Picked up again by kick() once the scroll settles.
        if (scrolling) return;
        if (now - lastDraw < 32) {
          if (visible && !document.hidden) raf = requestAnimationFrame(frame);
          return;
        }
        lastDraw = now;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000;
      if (!reduce) intro = Math.min(1, Math.max(0, (now - introStart) / 1000) / 1.7);
      const eased = 1 - Math.pow(1 - intro, 3);

      const k = 1 - Math.pow(0.0009, dt);
      const nx = lag.x + (mouse.x - lag.x) * k;
      const ny = lag.y + (mouse.y - lag.y) * k;
      vel.x = vel.x * 0.85 + ((nx - lag.x) / Math.max(dt, 0.001)) * 0.15;
      vel.y = vel.y * 0.85 + ((ny - lag.y) / Math.max(dt, 0.001)) * 0.15;
      lag.x = nx;
      lag.y = ny;
      hover += (hoverTarget - hover) * (1 - Math.pow(0.02, dt));

      gl.uniform1f(uTime, reduce ? 12 : t);
      gl.uniform2f(uLag, lag.x, lag.y);
      gl.uniform2f(uVel, reduce ? 0 : vel.x, reduce ? 0 : vel.y);
      gl.uniform1f(uIntro, eased);
      gl.uniform1f(uHover, hover);
      gl.uniform3fv(uSplat, splats);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && visible && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      kick();
    });
    io.observe(canvas);
    const onVis = () => kick();
    document.addEventListener('visibilitychange', onVis);
    const onScroll = () => {
      scrolling = true;
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        scrolling = false;
        kick();
      }, 160);
    };
    if (LITE) window.addEventListener('scroll', onScroll, { passive: true });

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { resize(); kick(); }, 120);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(canvas);

    // Wait for the display face so the name is drawn in it, not a fallback.
    let alive = true;
    document.fonts
      .load('800 100px "Bricolage Grotesque Variable"')
      .catch(() => undefined)
      .then(() => {
        if (!alive) return;
        resize();
        start = performance.now();
        canvas.dataset.ready = 'true';
        kick();
        return introDone();
      })
      .then(() => {
        if (!alive) return;
        introStart = performance.now();
        kick();
      });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(scrollTimer);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      // No loseContext here: React StrictMode re-runs this effect on the same canvas.
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full opacity-0 mix-blend-multiply transition-opacity duration-300 data-[ready=true]:opacity-100"
      />
      {!glOk && (
        <p
          aria-hidden="true"
          className="display absolute inset-x-[2.2vw] bottom-[4.5vh] text-blue text-[14.5vw] max-[900px]:text-[27vw]"
        >
          Mit Makwana
        </p>
      )}
    </>
  );
}
