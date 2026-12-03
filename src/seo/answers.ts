/*
  The questions a recruiter, or an answer engine, asks first. One source for
  the visible Answers section and the FAQPage structured data, so the two can
  never drift apart. Every fact comes from the resume
  (public/Mit_Makwana_Resume.pdf), src/data.ts or src/cases.ts.

  An answer is a list of parts: plain text, or a link. The first sentence
  always answers the question on its own.
*/
import { EMAIL, GITHUB, LINKEDIN, RESUME, log, toolkit } from '../data';

export type Part = string | { text: string; href: string };
export type Answer = { q: string; a: Part[] };

// "99 Care OS and seven client websites." — the count lives in the log, so it stays in step.
const sites = log[0].detail.match(/(\w+) client websites/)?.[1] ?? 'seven';

const stack = toolkit.map((t) => `${t.group}: ${t.items.join(', ')}.`).join(' ');

export const answers: Answer[] = [
  {
    q: 'Who is Mit Makwana?',
    a: [
      'Mit Makwana is an AI engineer in Surat, India, who turns business problems into AI and software that pays for itself. ',
      'He is studying for an MSc in Artificial Intelligence at AURO University and is building toward AI leadership, with Chief AI Officer as the long-term goal.',
    ],
  },
  {
    q: 'What does he build?',
    a: [
      'He builds AI and software that real businesses run on: operations platforms, WhatsApp automation and intake bots, AI agents, RAG systems that cite their sources, and client websites. ',
      'He prices a feature before he builds it, keeps people in charge of risky decisions, and reports results honestly.',
    ],
  },
  {
    q: 'What has he shipped, and with what results?',
    a: [
      'His main production system is ',
      { text: '99 Care OS', href: '/work/99-care' },
      `, which a Surat home-care agency has run on for six months: 91 invoices for 38 clients, ₹3.45 lakh in deposits tracked, 116 caregivers and 26 active clients in one system, and about 4.5 hours of billing work saved a month (an estimate). `,
      `He has also designed and built ${sites} client websites, and co-built `,
      { text: 'AEGISOPS', href: '/work/aegisops' },
      ', an incident-recovery co-pilot whose safety-constrained PPO recovered 94% of 100 holdout incidents in simulation, on par with the runbook’s 92%.',
    ],
  },
  {
    q: 'What is his tech stack?',
    a: ['He works from the model to the deployed product. ', stack],
  },
  {
    q: 'Where is he based, and in what time zone?',
    a: ['He is based in Surat, Gujarat, India, on India Standard Time (UTC+5:30). ', 'He works remotely and is available globally.'],
  },
  {
    q: 'Is he available, and for what kind of roles?',
    a: [
      'Yes. He is open to full-time and contract roles, and available globally. ',
      'He works as an AI engineer and full-stack developer, and is building toward AI leadership.',
    ],
  },
  {
    q: 'How can I contact Mit Makwana?',
    a: [
      'Email him at ',
      { text: EMAIL, href: `mailto:${EMAIL}` },
      ' or message him on ',
      { text: 'LinkedIn', href: LINKEDIN },
      '. His code is on ',
      { text: 'GitHub', href: GITHUB },
      ', and his ',
      { text: 'resume is a PDF', href: RESUME },
      '.',
    ],
  },
];

/** The answer as one plain string, for structured data and plain-text files. */
export const answerText = (a: Answer) => a.a.map((p) => (typeof p === 'string' ? p : p.text)).join('');
