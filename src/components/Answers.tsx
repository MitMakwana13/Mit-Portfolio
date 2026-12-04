import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import { answers } from '../seo/answers';
import type { Part } from '../seo/answers';
import { LIFT } from '../lib/motion';

/*
  A printed fact sheet: the questions people ask first, answered straight. The
  same array feeds the FAQPage structured data, so the page and the data never
  disagree. Every answer is always in the DOM; nothing is collapsed.
  The one motion: the pink plate behind the sheet drops into register.
  The figures that carry proof sit on a flat of pink, a second pass of the press.
*/

const external = (href: string) => /^https?:\/\//.test(href);

// Rupees, decimals, times and percentages travel with their number. Digits inside a name (n8n) are not figures.
const FIGURE = /(?<!\w)(₹?\d+(?:[.,:]\d+)*%?)(?!\w)/;

function Figures({ text }: { text: string }) {
  return (
    <>
      {text.split(FIGURE).map((bit, i) =>
        i % 2 ? (
          <span key={i} className="fig">
            {bit}
          </span>
        ) : (
          bit
        ),
      )}
    </>
  );
}

function Inline({ part }: { part: Part }) {
  if (typeof part === 'string') return <Figures text={part} />;
  const ext = external(part.href);
  return (
    <a
      href={part.href}
      {...(ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className="font-semibold text-blue underline decoration-pink decoration-2 underline-offset-[3px] hover:decoration-blue"
    >
      {part.text}
      {ext && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

export default function Answers() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.aq-sheet',
        { '--plate-x': '26px', '--plate-y': '-18px' },
        { '--plate-x': '8px', '--plate-y': '8px', duration: 0.6, ease: LIFT, scrollTrigger: { trigger: '.aq-sheet', start: 'top 82%', once: true } },
      );
    }, root.current!);
    return () => drop(ctx);
  }, []);

  return (
    <section ref={root} id="answers" aria-labelledby="answers-title" className="relative px-[2.2vw] pb-[clamp(96px,16vh,200px)] pt-[clamp(24px,4vh,64px)]">
      <div className="grid grid-cols-12 gap-x-6 gap-y-10">
        <header className="col-span-12 lg:sticky lg:top-[12vh] lg:col-span-3 lg:self-start">
          <h2 id="answers-title" className="display text-[clamp(80px,7.6vw,160px)] text-blue">
            Answers
          </h2>
          <p className="mt-6 max-w-[30ch] text-[clamp(17px,1.25vw,21px)] leading-[1.45]">
            The questions people ask first, answered straight. Same facts as the resume.
          </p>
        </header>

        <div className="col-span-12 lg:col-span-9">
          <div
            className="aq-sheet plate relative bg-[#fbfaf7] px-[clamp(20px,3.4vw,60px)] py-[clamp(14px,2.4vw,40px)]"
            style={{ '--plate-x': '8px', '--plate-y': '8px' } as React.CSSProperties}
          >
            <div>
              {answers.map((item) => (
                // Question on the left, answer on the right, read across like a spec sheet.
                <article
                  key={item.q}
                  className="grid gap-x-[clamp(24px,3vw,56px)] gap-y-3 border-t-2 border-blue/15 py-[clamp(22px,2.4vw,38px)] first:border-t-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]"
                >
                  <h3 className="max-w-[22ch] text-balance text-[clamp(22px,1.75vw,30px)] font-semibold leading-[1.12] tracking-[-0.02em] text-blue">
                    {item.q}
                  </h3>
                  <p className="max-w-[60ch] text-pretty text-[clamp(17px,1.2vw,20px)] leading-[1.6] lg:pt-[0.2em]">
                    {item.a.map((part, n) => (
                      <Inline key={n} part={part} />
                    ))}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
