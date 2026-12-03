import { certificates, log, toolkit } from '../data';

// Dates keep the machine voice for their words, but the digits are set in the sans:
// Pixelify's 5 reads as S or 8, and a misread year is a wrong fact.
function Figures({ text }: { text: string }) {
  return text.split(/(\d+)/).map((part, i) =>
    /^\d+$/.test(part) ? (
      <span key={i} className="pixel-num">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export default function Log() {
  return (
    <section id="log" aria-labelledby="log-title" className="relative px-[2.2vw] pb-[clamp(96px,16vh,200px)] pt-[clamp(64px,10vh,140px)]">
      <div className="grid grid-cols-12 gap-x-6 gap-y-16">
        <div className="col-span-12 lg:col-span-7">
          <h2 id="log-title" className="display text-[clamp(88px,15vw,290px)] text-blue">
            Log
          </h2>
          <ol className="mt-10 border-t-2 border-blue/30">
            {log.map((entry) => (
              <li key={entry.what} className="grid grid-cols-12 gap-x-6 border-b-2 border-blue/30 py-6">
                <span className="pixel col-span-12 text-[16px] text-blue sm:col-span-3">
                  <Figures text={entry.when} />
                </span>
                <div className="col-span-12 mt-1 sm:col-span-9 sm:mt-0">
                  <p className="text-[clamp(22px,1.9vw,34px)] font-bold leading-[1.1] tracking-[-0.02em]">{entry.what}</p>
                  <p className="mt-1 text-[16px] font-semibold text-blue">{entry.where}</p>
                  <p className="mt-2 max-w-[52ch] text-[16px] leading-[1.5]">{entry.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <aside className="col-span-12 lg:col-span-4 lg:col-start-9 lg:pt-[clamp(40px,8vw,160px)]" aria-label="Toolkit and certificates">
          <h3 className="text-[clamp(24px,1.8vw,32px)] font-bold tracking-[-0.02em] text-blue">Toolkit</h3>
          <div className="mt-5 flex flex-col gap-5">
            {toolkit.map((t) => (
              <div key={t.group}>
                <p className="pixel text-[15px] text-ink/70">{t.group}</p>
                <ul className="slash-list mt-1.5 text-[clamp(18px,1.3vw,23px)] font-semibold leading-[1.4] tracking-[-0.01em] text-blue">
                  {t.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <h3 className="mt-14 text-[clamp(24px,1.8vw,32px)] font-bold tracking-[-0.02em] text-blue">Certificates</h3>
          <ul className="mt-4 flex flex-col gap-4">
            {certificates.map((c) => (
              <li key={c.name}>
                <p className="text-[17px] font-semibold leading-snug">{c.name}</p>
                <p className="text-[15px] text-ink/75">
                  {c.by}, {c.when}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-14 rounded-[6px] bg-pink p-6 text-ink">
            <h3 className="text-[22px] font-bold tracking-[-0.02em]">Studying next</h3>
            <p className="mt-2 text-[16px] leading-[1.5]">
              AI governance and risk: NIST AI RMF, the EU AI Act, ISO/IEC 42001 and India's DPDP Act. The rules a Chief AI Officer has to live by.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
