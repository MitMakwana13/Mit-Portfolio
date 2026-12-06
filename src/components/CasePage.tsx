import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import type { Case } from '../cases';
import { cases } from '../cases';
import { pageReveal } from '../lib/intro';
import Contact from './Contact';
import Seam from './Seam';

const clip: Record<Case['cover']['shape'], string> = {
  circle: 'circle(50% at 50% 50%)',
  arch: 'inset(0 0 0 0 round 50% 50% 0 0)',
  diamond: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
};

const dots = (color: string, size = 14) => ({
  backgroundImage: `radial-gradient(${color} 36%, transparent 38%)`,
  backgroundSize: `${size}px ${size}px`,
});

// "Home care, India" reads mid-sentence as "home care, India": lower only the first letter, so place names keep their capital.
// An acronym at the start ("AI ...") is left as it is.
const sentenceCase = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

// Pixelify's 5 reads as S or 8: in a pixel-font line, the digits that carry proof print in the sans.
const withNums = (text: string) =>
  text.split(/(\d+(?:[.,]\d+)*)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="pixel-num">
        {part}
      </span>
    ) : (
      part
    ),
  );

/* A printed cover for work without a screenshot: no fake UI, just the idea. */
function PrintedCover({ c }: { c: Case }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-pink">
      <div
        className="cs-shape absolute right-[-14vw] top-[6%] aspect-square h-[58%] mix-blend-multiply lg:right-[6vw] lg:top-1/2 lg:h-[120%] lg:-translate-y-1/2"
        style={{ ...dots('#3049e0', 16), clipPath: clip[c.cover.shape] }}
      />
      <div className="absolute left-[-4vw] top-[-12vh] aspect-square h-[70%] rounded-full mix-blend-multiply" style={dots('#2e1587', 10)} />
    </div>
  );
}

function Rule() {
  return <div aria-hidden="true" className="h-[2px] w-full bg-blue/20" />;
}

function Block({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="grid grid-cols-12 gap-x-6 gap-y-8 px-[2.2vw] py-[clamp(72px,12vh,150px)]">
      <h2 className="display col-span-12 text-[clamp(48px,5.4vw,104px)] text-blue lg:col-span-4">
        <span className="lg:sticky lg:top-[14vh] lg:block">{title}</span>
      </h2>
      <div className="col-span-12 lg:col-span-7 lg:col-start-6">{children}</div>
    </section>
  );
}

export default function CasePage({ c }: { c: Case }) {
  const root = useRef<HTMLDivElement>(null);
  const index = cases.indexOf(c);
  const next = cases[(index + 1) % cases.length];

  useLayoutEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    let alive = true;

    const ctx = gsap.context(() => {
      // Title prints in letter by letter, pink plate first, blue landing on it.
      // When the title arrives by handoff it is already on screen: no per-letter reveal.
      if (document.documentElement.dataset.handoff !== '1') gsap.set('.cs-char', { yPercent: 110 });
      gsap.set('.cs-intro', { clipPath: 'inset(0 0 100% 0)', y: 20 });

      // Cover: the print slides out of the press, then settles as you scroll.
      const has = (sel: string) => !!root.current!.querySelector(sel);
      if (has('.cs-cover-inner'))
        gsap.fromTo('.cs-cover-inner', { scale: 1.18 }, {
          scale: 1,
          ease: 'none',
          scrollTrigger: { trigger: '.cs-cover', start: 'top bottom', end: 'bottom top', scrub: true },
        });
      if (has('.cs-print'))
        gsap.fromTo('.cs-print', { yPercent: 14, rotate: -4, scale: 0.9 }, {
          yPercent: -8,
          rotate: 1.5,
          scale: 1,
          ease: 'none',
          scrollTrigger: { trigger: '.cs-cover', start: 'top bottom', end: 'bottom top', scrub: true },
        });
      gsap.fromTo('.cs-cover', { clipPath: 'inset(12% 6% 0% 6%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)',
        ease: 'none',
        scrollTrigger: { trigger: '.cs-cover', start: 'top 95%', end: 'top 25%', scrub: true },
      });
      gsap.fromTo('.cs-shape', { rotate: -30, yPercent: -10 }, {
        rotate: 20,
        yPercent: 10,
        ease: 'none',
        scrollTrigger: { trigger: '.cs-cover', start: 'top bottom', end: 'bottom top', scrub: true },
      });

      // The flow scrolls sideways on desktop, like pulling a long print through.
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        const track = document.querySelector<HTMLElement>('.cs-track');
        const pin = document.querySelector<HTMLElement>('.cs-flow');
        if (!track || !pin) return;
        const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
        gsap.to(track, {
          x: () => -dist(),
          ease: 'none',
          scrollTrigger: { trigger: pin, start: 'top top', end: () => `+=${dist()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true },
        });
        gsap.fromTo('.cs-progress', { scaleX: 0 }, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { trigger: pin, start: 'top top', end: () => `+=${dist()}`, scrub: true },
        });
      });

      // Figures never count up through wrong numbers: each one prints, top to bottom,
      // in a few hard steps, the true value from the first visible line.
      gsap.utils.toArray<HTMLElement>('.cs-fig').forEach((el) => {
        gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, {
          clipPath: 'inset(0 0 0% 0)',
          duration: 0.45,
          ease: 'steps(6)',
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        });
      });
    }, root.current!);

    pageReveal().then(() => {
      if (!alive) return;
      ctx.add(() => {
        if (document.documentElement.dataset.handoff !== '1') gsap.to('.cs-char', { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.035, delay: 0.05 });
        gsap.to('.cs-intro', { clipPath: 'inset(0 0 0% 0)', y: 0, duration: 1, ease: 'expo.out', stagger: 0.1, delay: 0.3 });
      });
    });

    return () => {
      alive = false;
      drop(ctx);
    };
  }, [c]);

  return (
    <div ref={root}>
      <article aria-labelledby="cs-title">
        {/* Masthead */}
        <header className="grid grid-cols-12 gap-x-6 px-[2.2vw] pb-[clamp(48px,8vh,96px)] pt-[clamp(110px,17vh,190px)]">
          <div className="cs-intro col-span-12 mb-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href="/#work"
              className="inline-flex h-10 items-center rounded-full bg-blue px-5 text-[15px] pointer-coarse:h-11 font-semibold text-paper transition-colors duration-300 hover:bg-pink hover:text-ink"
            >
              All work
            </a>
            <p className="pixel text-[15px] text-blue">
              Case study {index + 1} of {cases.length}. {c.kind}, {sentenceCase(c.field)}.
            </p>
          </div>
          <h1 id="cs-title" className="display col-span-12 overflow-hidden pb-[0.04em] text-[clamp(56px,24vw,84px)] text-blue sm:text-[clamp(84px,14.5vw,280px)]" aria-label={c.name}>
            {/* Letters ride inside unbreakable words, so a long name wraps between words, never mid-word. */}
            {c.name.split(' ').map((word, w) => (
              <span key={w} aria-hidden="true">
                {w > 0 && ' '}
                <span className="inline-block whitespace-nowrap">
                  {[...word].map((ch, i) => (
                    <span key={i} className="cs-char inline-block">
                      {ch}
                    </span>
                  ))}
                </span>
              </span>
            ))}
          </h1>
          <p className="cs-intro col-span-12 mt-10 max-w-[30ch] text-[clamp(24px,2.15vw,40px)] font-semibold leading-[1.12] tracking-[-0.015em] text-ink lg:col-span-7">
            {c.lede}
          </p>
          <dl className="cs-intro col-span-12 mt-10 grid grid-cols-2 gap-x-6 gap-y-5 self-end text-[16px] leading-snug lg:col-span-4 lg:col-start-9 lg:grid-cols-1">
            {c.meta.map(([k, v]) => (
              <div key={k} className="border-t-2 border-blue/20 pt-2">
                <dt className="pixel text-[14px] text-blue">{k}</dt>
                <dd className="mt-0.5 break-words font-semibold text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </header>

        {/* Cover */}
        {c.image ? (
          <div className="cs-cover relative flex h-[clamp(440px,74svh,680px)] items-center justify-center overflow-hidden bg-blue md:h-[clamp(520px,100vh,1100px)]">
            <div aria-hidden="true" className="cs-shape absolute -left-[8vw] -top-[18vh] h-[78vh] w-[78vh] rounded-full" style={dots('#ff4fa3', 14)} />
            <div aria-hidden="true" className="absolute -bottom-[22vh] right-[4vw] h-[52vh] w-[52vh] rounded-full mix-blend-multiply" style={dots('#2e1587', 10)} />
            <figure className="cs-print relative w-[86vw] md:w-[min(78vw,1320px)]">
              <div className="aspect-[16/10] overflow-hidden bg-paper plate [--plate-x:6px] [--plate-y:6px] md:[--plate-x:10px] md:[--plate-y:10px]">
                {/* The client's own screenshot stays clean: a misregistered filter here made their product look broken. */}
                <img src={c.image} alt={c.imageAlt ?? `${c.name} website`} className="h-full w-full object-cover object-top" />
              </div>
              {c.imageCaption && (
                <figcaption className="pixel mt-5 text-[15px] text-paper/85">
                  {/* On a phone the caption lands on the dot screens: print it on a blue slug so it stays readable. */}
                  <span className="bg-blue px-1.5 py-0.5 text-paper [box-decoration-break:clone] [-webkit-box-decoration-break:clone] md:bg-transparent md:p-0 md:text-paper/85">
                    {c.imageCaption}
                  </span>
                </figcaption>
              )}
            </figure>
          </div>
        ) : (
          <div className="cs-cover relative h-[clamp(420px,88vh,980px)] overflow-hidden bg-pink">
            <div className="cs-cover-inner absolute inset-0">
              <PrintedCover c={c} />
            </div>
            <p className="display absolute bottom-[7vh] left-[2.2vw] max-w-[11ch] text-[clamp(72px,9.4vw,184px)] text-blue mix-blend-multiply">
              {c.cover.line}
            </p>
          </div>
        )}

        <Block title="The problem">
          <ul className="grid gap-7">
            {c.problem.map((p) => (
              <li key={p} className="max-w-[46ch] text-[clamp(20px,1.6vw,28px)] leading-[1.35] text-ink">
                <span aria-hidden="true" className="mr-3 inline-block h-3 w-3 translate-y-[-0.12em] rounded-full bg-pink align-middle" />
                {p}
              </li>
            ))}
          </ul>
        </Block>

        {/* The flow: a real sequence, so it gets numbers. */}
        <section aria-labelledby="cs-flow-title" className="cs-flow relative overflow-hidden bg-blush lg:h-[100svh]">
          <div className="flex h-full flex-col justify-center py-[clamp(72px,12vh,140px)] lg:py-0">
            <div className="grid grid-cols-12 gap-x-6 px-[2.2vw]">
              <h2 id="cs-flow-title" className="display col-span-12 text-[clamp(44px,5vw,96px)] text-blue lg:col-span-7">
                {c.flow.title}
              </h2>
              <p className="col-span-12 mt-4 max-w-[38ch] self-end text-[clamp(17px,1.2vw,21px)] leading-[1.45] text-ink lg:col-span-4 lg:col-start-9 lg:mt-0">
                {c.flow.caption}
              </p>
            </div>
            <ol className="cs-track mt-[6vh] flex flex-col gap-4 px-[2.2vw] lg:w-max lg:flex-row lg:gap-0">
              {c.flow.steps.map((s, i) => (
                <li
                  key={s.name}
                  className="cs-ticket relative flex min-h-[180px] overflow-hidden rounded-[6px] bg-[#fbfaf7] text-ink plate plate-blue lg:mr-[1.4vw] lg:h-[40vh] lg:w-[clamp(440px,33vw,600px)]"
                >
                  {/* The stub: pink stock with the number printed over it in blue, so it overprints violet. */}
                  <div className="relative flex w-[34%] shrink-0 items-end bg-pink p-5 lg:p-6">
                    <span className="display text-[clamp(64px,6.4vw,124px)] leading-[0.8] text-blue mix-blend-multiply">{String(i + 1).padStart(2, '0')}</span>
                  </div>
                  {/* Perforation, with the two punched notches a ticket tears along. */}
                  <div aria-hidden="true" className="relative w-0 border-l-2 border-dashed border-blue/35">
                    <span className="absolute -left-[11px] -top-[11px] h-5 w-5 rounded-full bg-blush" />
                    <span className="absolute -bottom-[11px] -left-[11px] h-5 w-5 rounded-full bg-blush" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-end p-6 lg:p-7">
                    <p className="display text-[clamp(32px,2.6vw,50px)] text-blue">{s.name}</p>
                    <p className="mt-3 max-w-[30ch] text-[clamp(16px,1.1vw,18px)] leading-[1.45]">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mx-[2.2vw] mt-[5vh] hidden h-[3px] bg-blue/15 lg:block">
              <div className="cs-progress h-full origin-left bg-blue" />
            </div>
          </div>
        </section>

        <Block title="What I built">
          <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
            {c.built.map((b) => (
              <div key={b.title} className="border-t-2 border-blue pt-4">
                <h3 className="text-[clamp(20px,1.45vw,26px)] font-bold leading-tight tracking-[-0.01em] text-blue">{b.title}</h3>
                <p className="mt-2 text-[17px] leading-[1.5] text-ink">{b.body}</p>
              </div>
            ))}
          </div>
        </Block>

        {/* The decisions, printed on violet stock. */}
        <section aria-labelledby="cs-calls" className="relative overflow-hidden bg-violet px-[2.2vw] py-[clamp(80px,14vh,170px)] text-paper">
          <div aria-hidden="true" className="absolute -right-[6vw] -top-[30vh] hidden h-[54vh] w-[54vh] rounded-full opacity-90 lg:block" style={dots('#ff4fa3', 14)} />
          <h2 id="cs-calls" className="display relative text-[clamp(56px,7vw,136px)]">
            The calls that mattered
          </h2>
          <div className="relative mt-[8vh] grid gap-x-10 gap-y-14 lg:grid-cols-2">
            {c.decision.map((d) => (
              <div key={d.title}>
                <h3 className="display text-[clamp(36px,3.4vw,64px)] text-pink">{d.title}</h3>
                <p className="mt-4 max-w-[42ch] text-[clamp(18px,1.35vw,23px)] leading-[1.45]">{d.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Numbers, or an honest status line when there are none yet. */}
        <section aria-labelledby="cs-numbers" className="bg-blue px-[2.2vw] py-[clamp(80px,14vh,170px)] text-paper">
          <div className="flex flex-wrap items-baseline justify-between gap-6">
            <h2 id="cs-numbers" className="display text-[clamp(56px,7vw,136px)]">
              {c.figures ? 'What happened' : 'Where it stands'}
            </h2>
            {c.figures && <p className="pixel text-[16px] text-blush">{c.figures.source}</p>}
          </div>
          {c.figures ? (
            <dl className={`mt-[8vh] grid gap-x-8 gap-y-14 sm:grid-cols-2 ${c.figures.items.length > 2 ? 'lg:grid-cols-3' : ''}`}>
              {c.figures.items.map((f) => (
                <div key={f.label} className="border-t-2 border-paper/30 pt-5">
                  <dt className="sr-only">{f.label}</dt>
                  <dd>
                    <span className="cs-fig display block text-[clamp(84px,8.6vw,170px)]" data-value={f.value}>
                      {f.value}
                    </span>
                    <span className="mt-3 block max-w-[26ch] text-[clamp(17px,1.25vw,21px)] font-semibold leading-snug">{f.label}</span>
                    {f.note && <span className="pixel mt-3 block max-w-[34ch] text-[14px] leading-[1.5] text-paper/90">{withNums(f.note)}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-[6vh] max-w-[34ch] break-words text-[clamp(26px,2.4vw,44px)] font-semibold leading-[1.15]">{c.status}</p>
          )}
        </section>

        {c.quote && (
          <figure className="px-[2.2vw] py-[clamp(90px,16vh,190px)]">
            <blockquote className="display max-w-[22ch] text-[clamp(48px,5.8vw,112px)] text-blue" style={{ fontVariationSettings: '"wdth" 85' }}>
              <span aria-hidden="true" className="text-pink">“</span>
              {c.quote.text}
              <span aria-hidden="true" className="text-pink">”</span>
            </blockquote>
            <figcaption className="pixel mt-8 text-[16px] text-ink">{c.quote.by}</figcaption>
          </figure>
        )}

        {(c.learned || c.next) && (
          <>
            <Rule />
            <section className="grid grid-cols-12 gap-x-6 gap-y-14 px-[2.2vw] py-[clamp(72px,12vh,150px)]">
              {c.learned && (
                <div className="col-span-12 lg:col-span-5">
                  <h2 className="display text-[clamp(44px,4.4vw,84px)] text-blue">What I learned</h2>
                  <ul className="mt-8 grid gap-5">
                    {c.learned.map((l) => (
                      <li key={l} className="max-w-[44ch] text-[18px] leading-[1.5]">
                        {l}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {c.next && (
                <div className="col-span-12 lg:col-span-5 lg:col-start-8">
                  <h2 className="display text-[clamp(44px,4.4vw,84px)] text-blue">What’s next</h2>
                  <ul className="mt-8 grid gap-5">
                    {c.next.map((l) => (
                      <li key={l} className="max-w-[44ch] text-[18px] leading-[1.5]">
                        {l}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </>
        )}

        <Rule />
        <section className="grid grid-cols-12 gap-x-6 gap-y-8 px-[2.2vw] py-[clamp(56px,9vh,110px)]">
          <h2 className="pixel col-span-12 text-[16px] text-blue lg:col-span-2">Built with</h2>
          <ul className="slash-list col-span-12 text-[clamp(20px,1.6vw,28px)] font-semibold leading-[1.35] tracking-[-0.01em] text-blue lg:col-span-6">
            {c.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <div className="col-span-12 flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            {c.links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center rounded-full bg-blue px-6 text-[17px] font-semibold text-paper transition-colors duration-300 hover:bg-pink hover:text-ink"
              >
                {l.label}
              </a>
            ))}
          </div>
        </section>
      </article>

      {/* Next case: the whole slab is the link. Its bottom padding clears the 150px seam that rises into it. */}
      <a
        href={`/work/${next.slug}`}
        data-cursor="Next"
        className="group relative block overflow-hidden bg-blue px-[2.2vw] pb-[calc(150px_+_clamp(40px,6vh,80px))] pt-[clamp(64px,10vh,130px)] text-paper"
      >
        <span
          aria-hidden="true"
          className="absolute inset-0 origin-bottom scale-y-0 bg-pink mix-blend-multiply transition-transform duration-700 ease-print group-hover:scale-y-100 group-focus-visible:scale-y-100"
        />
        <span className="pixel relative block text-[16px] text-pink transition-colors duration-500 group-hover:text-paper">Next case study</span>
        <span className="display relative mt-4 block text-[clamp(56px,24vw,84px)] transition-[color,transform] duration-700 ease-print group-hover:translate-x-[1.5vw] group-hover:text-blush sm:text-[clamp(84px,13vw,250px)]">
          <span data-flip-title>{next.name}</span>
        </span>
        <span className="relative mt-4 block max-w-[48ch] text-[clamp(17px,1.25vw,21px)] leading-[1.45] text-paper/80 transition-colors duration-500">
          {next.lede}
        </span>
      </a>

      <Seam ink="pink" at="top" over="blue" />
      <Contact />
    </div>
  );
}
