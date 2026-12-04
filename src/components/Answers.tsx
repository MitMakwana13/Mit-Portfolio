import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import { answers } from '../seo/answers';
import type { Part } from '../seo/answers';
import { LIFT } from '../lib/motion';

/*
  A printed Q&A sheet: the questions people ask first, answered straight. The
  same array feeds the FAQPage structured data, so the page and the data never
  disagree. Every answer is always in the DOM; nothing is collapsed.
  The one motion: the pink plate behind the sheet drops into register.
*/

const external = (href: string) => /^https?:\/\//.test(href);

function Inline({ part }: { part: Part }) {
  if (typeof part === 'string') return <>{part}</>;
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
        <header className="col-span-12 lg:sticky lg:top-[12vh] lg:col-span-4 lg:self-start">
          {/* Pixelify's 5 reads as S, so the figures are set in the sans. */}
          <p className="pixel text-[16px] text-blue">
            Q&amp;A, <span className="pixel-num">{String(answers.length).padStart(2, '0')}</span> questions
          </p>
          <h2 id="answers-title" className="display mt-3 text-[clamp(80px,8.2vw,170px)] text-blue">
            Answers
          </h2>
          <p className="mt-6 max-w-[34ch] text-[clamp(17px,1.25vw,21px)] leading-[1.45]">
            The questions people ask first, answered straight. Same facts as the resume.
          </p>
        </header>

        <div className="col-span-12 lg:col-span-8">
          <div
            className="aq-sheet plate relative rounded-[6px] bg-[#fbfaf7] px-[clamp(20px,3vw,52px)] py-[clamp(6px,1.2vw,18px)]"
            style={{ '--plate-x': '8px', '--plate-y': '8px' } as React.CSSProperties}
          >
            <ol>
              {answers.map((item, i) => (
                <li key={item.q} className="grid grid-cols-12 gap-x-5 border-b-2 border-dashed border-blue/25 py-[clamp(22px,2.4vw,36px)] last:border-b-0">
                  <span aria-hidden="true" className="col-span-12 mb-2 text-[16px] text-blue sm:col-span-1 sm:mb-0 sm:pt-[0.35em]">
                    <span className="pixel">Q</span>
                    <span className="pixel-num">{String(i + 1).padStart(2, '0')}</span>
                  </span>
                  <div className="col-span-12 sm:col-span-11">
                    <h3 className="display text-[clamp(36px,3.6vw,62px)] leading-[0.92] text-ink">{item.q}</h3>
                    <p className="mt-4 max-w-[62ch] text-[clamp(17px,1.2vw,20px)] leading-[1.55]">
                      <span aria-hidden="true" className="mr-2 font-bold text-pink">
                        /
                      </span>
                      {item.a.map((part, n) => (
                        <Inline key={n} part={part} />
                      ))}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
