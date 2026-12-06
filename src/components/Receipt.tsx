import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { drop } from '../lib/teardown';
import { play } from '../lib/sound';
import { DROP, FEED } from '../lib/motion';

const lines: [string, string][] = [
  ['Caregivers managed', '116'],
  ['Active home-care clients', '26'],
  ['Invoices generated', '91'],
  ['Clients invoiced', '38'],
  ['Deposits tracked', '₹3,45,000'],
];

// One thermal line at the receipt's type size, in px. The head burns one of these per step.
const LINE = 21;
// How far the unprinted sheet still sits up inside the slot, so it reads as fed out, not unmasked.
const FEED_IN = 24;

function Barcode() {
  // Deterministic bars so the receipt prints the same every visit.
  const bars = Array.from({ length: 46 }, (_, i) => ((i * 37) % 11) % 4 + 1);
  return (
    <div className="flex h-12 items-stretch gap-[2px]" aria-hidden="true">
      {bars.map((w, i) => (
        <span key={i} className="bg-ink" style={{ width: w * 1.5, opacity: i % 7 === 3 ? 0 : 1 }} />
      ))}
    </div>
  );
}

export default function Receipt() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    // Reduced motion: the receipt is already printed and stamped. Nothing moves.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = root.current!;
    const sheet = el.querySelector<HTMLElement>('.rc-sheet')!;
    const head = el.querySelector<HTMLElement>('.rc-head')!;
    const stamp = el.querySelector<HTMLElement>('.rc-stamp')!;

    const ctx = gsap.context(() => {
      // A thermal printer: the sheet stays put and the head prints it top first, one line per step,
      // so the title and the figures come out before the barcode.
      const print = (trigger: Element, start: string, end: string) => {
        const proxy = { p: 0 };
        let height = sheet.offsetHeight;
        let lastStep = -1;
        let stamped = false;

        // The LIVE stamp waits off the page until the last line is out, then drops and stops dead.
        const slam = gsap.timeline({ paused: true }).from(stamp, {
          scale: 2.8,
          rotate: -34,
          opacity: 0,
          duration: 0.3,
          ease: DROP,
          onComplete: () => {
            play('stamp');
            // The hit knocks the sheet off register for two frames, then it sits back on the plate.
            gsap.fromTo(sheet, { x: -3, '--plate-x': '7px' }, { x: 0, '--plate-x': '4px', duration: 0.07, ease: 'steps(2)' });
          },
        });

        const render = (fromScroll: boolean) => {
          const steps = Math.max(1, Math.round(height / LINE));
          const step = Math.floor(proxy.p * steps);
          if (step === lastStep) return;
          lastStep = step;
          const stepped = step / steps;
          const done = stepped >= 1;
          const y = (1 - stepped) * -FEED_IN;

          gsap.set(sheet, {
            y,
            // Only the printed lines show. Sides stay open so the blue plate's offset is not cut;
            // once it is all out the clip goes, and the plate shows under the last line too.
            clipPath: done ? 'none' : `inset(-8px -8px ${100 - stepped * 100}% -8px)`,
          });
          // The print head sits on the clip edge.
          gsap.set(head, { y: y + stepped * height - 1 });

          if (fromScroll) {
            if (!done) {
              // Each new line: the head flashes and chatters.
              gsap.fromTo(head, { opacity: 1 }, { opacity: 0, duration: 0.2, ease: FEED, overwrite: true });
              play('print');
            } else {
              gsap.set(head, { opacity: 0, overwrite: true });
            }
            if (done && !stamped) slam.play();
            if (!done && stamped) slam.reverse();
          } else {
            // Refresh or first paint: jump straight to the right state, no sound.
            gsap.set(head, { opacity: 0, overwrite: true });
            slam.progress(done ? 1 : 0, true);
          }
          stamped = done;
        };

        gsap.to(proxy, {
          p: 1,
          ease: FEED,
          scrollTrigger: {
            trigger,
            start,
            end,
            scrub: 0.6,
            // Re-measure the sheet when the layout changes, so a line stays one line.
            onRefresh: () => {
              height = sheet.offsetHeight;
              lastStep = -1;
              render(false);
            },
          },
          onUpdate: () => render(true),
        });
        render(false);

        return () => {
          gsap.killTweensOf([sheet, head]);
          gsap.set([sheet, head], { clearProps: 'all' });
        };
      };

      const mm = gsap.matchMedia();
      // Desktop: the printer is sticky, so the whole tall section drives the feed.
      mm.add('(min-width: 900px)', () => print(el, 'top 15%', 'bottom bottom'));
      // Mobile: the printer scrolls with the page, so print while it passes the lower third
      // and the print edge stays roughly in one place on screen.
      mm.add('(max-width: 899px)', () => print(el.querySelector('.rc-stage')!, 'top 70%', 'bottom 70%'));
    }, el);
    return () => drop(ctx);
  }, []);

  return (
    <section ref={root} aria-labelledby="receipt-title" className="relative px-[2.2vw] pb-[clamp(96px,14vh,180px)]">
      <div className="grid grid-cols-12 gap-x-6 gap-y-14 lg:min-h-[210vh]">
        <div className="col-span-12 lg:col-span-6">
          <div className="lg:sticky lg:top-[13vh]">
            <h2 id="receipt-title" className="display text-[clamp(64px,9.6vw,184px)] text-blue">
              Six months
              <br />
              of receipts
            </h2>
            <div className="mt-10 grid max-w-[46ch] gap-5 text-[clamp(17px,1.2vw,21px)] leading-[1.55]">
              <p>
                99 Care sends caregivers into families' homes across the city. The business ran on WhatsApp chats, notebooks and memory: who is with
                which family, who paid a deposit, what each client owes.
              </p>
              <p>
                I built the system the office now runs on. Client records, caregiver profiles and payslips, deposits, invoices generated from
                attendance, and WhatsApp messaging with an intake bot that copes with Hindi and messy replies. The business rules live in
                Postgres, so automation stays safe when a webhook fires twice.
              </p>
              <a
                href="/work/99-care"
                className="mt-2 inline-flex w-fit items-center gap-3 rounded-full bg-blue px-6 py-3.5 text-[17px] font-semibold text-paper transition-colors duration-300 hover:bg-pink hover:text-ink"
              >
                Read the 99 Care case study
              </a>
            </div>
          </div>
        </div>

        <div className="rc-stage col-span-12 lg:col-span-5 lg:col-start-8">
          {/* The printer: receipts feed out of the slot as you scroll. */}
          <div className="relative mx-auto max-w-[440px] lg:sticky lg:top-[9vh]">
            {/* The printer mouth: a flat blue housing with a dark ink lip the paper comes out of. */}
            <div className="relative z-10 h-9 bg-blue" aria-hidden="true">
              <div className="absolute inset-x-2 bottom-0 h-2.5 bg-ink" />
            </div>
            <div className="-mt-2.5 overflow-hidden px-4 pt-2.5">
              <div className="relative">
                <div className="rc-sheet relative">
                  {/* The second plate: a blue sheet printed a few px off register under the paper.
                      The perforation mask would eat a box-shadow, so the plate is its own perforated sheet. */}
                  <div
                    aria-hidden="true"
                    className="perforated absolute inset-0 bg-blue"
                    style={{ transform: 'translate(var(--plate-x, 4px), var(--plate-y, 4px))' }}
                  />
                  <div className="rc-paper perforated relative bg-[#fbfaf7] px-7 pb-8 pt-8 text-ink">
                    <div className="pixel text-[14px] leading-[1.5] 2xl:text-[15px] 2xl:leading-[1.6]">
                      <p className="text-center text-[22px] font-semibold text-blue">99 CARE OS</p>
                      <p className="text-center">Home-care agency, India</p>
                      <p className="text-center">Live in production, 6 months</p>
                      <p className="my-3 overflow-hidden whitespace-nowrap text-ink/70" aria-hidden="true">
                        {'- '.repeat(40)}
                      </p>
                      <dl>
                        {lines.map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-6">
                            <dt>{k}</dt>
                            <dd className="pixel-num text-right">{v}</dd>
                          </div>
                        ))}
                      </dl>
                      <p className="my-3 overflow-hidden whitespace-nowrap text-ink/70" aria-hidden="true">
                        {'- '.repeat(40)}
                      </p>
                      <div className="flex items-baseline justify-between gap-6 text-[20px] text-blue">
                        <span>Billing time saved</span>
                        <span className="pixel-num whitespace-nowrap">~4.5 h/mo</span>
                      </div>
                      {/* The one line not read off the database: the receipt says so on the line itself. */}
                      <p className="text-ink/70">
                        ESTIMATE: about <span className="pixel-num">20</span> min an invoice by hand,{' '}
                        <span className="pixel-num">2</span> in the system, ~<span className="pixel-num">15</span> invoices a month.
                      </p>
                      <div className="mt-2 flex justify-between gap-6">
                        <span>AI voice agent</span>
                        <span className="text-right">switched off</span>
                      </div>
                      <p className="text-ink/70">Cost per minute was more than it saved. WhatsApp does intake now.</p>
                      <p className="my-3 overflow-hidden whitespace-nowrap text-ink/70" aria-hidden="true">
                        {'- '.repeat(40)}
                      </p>
                      <p className="text-ink/70">React, TypeScript, Supabase, Edge Functions, WhatsApp APIs, Vercel</p>
                      <p className="mt-6 text-center">Counts from the production database. Time saved is an estimate.</p>
                      <div className="mt-5 flex justify-center">
                        <Barcode />
                      </div>
                      <p className="mt-2 text-center text-[13px] text-ink/70">Thank you for reading</p>
                    </div>
                    {/* a stamp, slightly off register */}
                    <div
                      aria-hidden="true"
                      className="rc-stamp pixel pointer-events-none absolute -right-4 top-[7%] rotate-[-14deg] rounded-md border-[3px] border-pink px-3 py-1 text-[22px] font-semibold text-pink mix-blend-multiply"
                    >
                      LIVE
                    </div>
                  </div>
                </div>
                {/* The print head: a blush line on the clip edge that flashes as each line burns in. */}
                <div aria-hidden="true" className="rc-head pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-blush opacity-0" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
