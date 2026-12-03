/*
  The readable text of every page as plain blocks: headings, paragraphs and
  lists. The build renders these blocks twice, as static HTML inside #root
  (for crawlers that never run JavaScript) and as markdown (llms-full.txt).
  Everything here is read from data.ts, cases.ts and answers.ts.
*/
import { EMAIL, GITHUB, LINKEDIN, RESUME, certificates, log, principles, toolkit, work } from '../data';
import { cases } from '../cases';
import type { Case } from '../cases';
import { answers } from './answers';
import type { Part } from './answers';
import { NAME, caseImage, casePath } from './meta';

export type Inline = Part;
export type Block =
  | { t: 'h'; level: 1 | 2 | 3; text: string; id?: string }
  | { t: 'p'; parts: Inline[] }
  | { t: 'ul'; items: Inline[][]; ordered?: boolean }
  | { t: 'quote'; text: string; by: string }
  | { t: 'figure'; src: string; alt: string; width?: number; height?: number; caption?: string }
  | { t: 'section'; id?: string; blocks: Block[] };

const p = (...parts: Inline[]): Block => ({ t: 'p', parts });
const h = (level: 1 | 2 | 3, text: string, id?: string): Block => ({ t: 'h', level, text, id });
const ul = (items: Inline[][], ordered = false): Block => ({ t: 'ul', items, ordered });
const section = (id: string | undefined, ...blocks: Block[]): Block => ({ t: 'section', id, blocks });

export const contactBlocks = (): Block[] => [
  h(2, 'Contact'),
  p('Open to full-time and contract roles, available globally. Based in Surat, India (UTC+5:30).'),
  ul([
    ['Email: ', { text: EMAIL, href: `mailto:${EMAIL}` }],
    ['LinkedIn: ', { text: 'linkedin.com/in/mitmakwana', href: LINKEDIN }],
    ['GitHub: ', { text: 'github.com/MitMakwana13', href: GITHUB }],
    ['Resume: ', { text: 'Mit_Makwana_Resume.pdf', href: RESUME }],
  ]),
];

const caseLinks = (except?: Case): Block =>
  ul(cases.filter((c) => c !== except).map((c) => [{ text: c.name, href: casePath(c) }, `: ${c.kind}, ${c.field}. ${c.lede}`]));

// "99 Care OS and seven client websites." The count lives in the log, so it stays in step.
const sites = log[0].detail.match(/(\w+) client websites/)?.[1] ?? 'seven';

export function homeBlocks(): Block[] {
  const care = cases.find((c) => c.slug === '99-care')!;
  return [
    section(
      'top',
      h(1, `${NAME}, AI engineer in Surat, India`),
      // One voice, the site's own first person, and the pitch said once.
      p("I turn business problems into AI and software that pays for itself, and I switch it off when it doesn't."),
      p(
        `A home-care agency has run its operations on my system for six months, and I have designed and built ${sites} client websites. `,
        'I decide where AI is worth it: I cost features before building, keep people in charge of risky decisions, and report results honestly.',
      ),
      p('Open to full-time and contract roles. MSc AI at AURO University, working toward Chief AI Officer.'),
    ),
    section(
      'receipt',
      h(2, 'Six months of receipts: 99 Care OS'),
      p(care.lede, ' ', { text: 'Read the 99 Care case study', href: casePath(care) }, '.'),
      ...(care.figures
        ? [p(care.figures.source, ':'), ul(care.figures.items.map((f) => [`${f.value} ${f.label}${f.note ? ` (${f.note})` : ''}`]))]
        : []),
    ),
    section(
      'work',
      h(2, 'Work'),
      ul(work.map((w) => [{ text: w.name, href: w.href }, ` (${w.kind}, ${w.field}${w.team ? ', co-built' : ''}): ${w.note}`])),
    ),
    section(
      'principles',
      h(2, 'How I decide where AI goes'),
      ...principles.flatMap((pr) => [h(3, pr.title), p(pr.body)]),
    ),
    section(
      'log',
      h(2, 'Log'),
      ul(log.map((l) => [`${l.when}: ${l.what}, ${l.where}. ${l.detail}`])),
      h(3, 'Toolkit'),
      ul(toolkit.map((t) => [`${t.group}: ${t.items.join(', ')}`])),
      h(3, 'Certificates'),
      ul(certificates.map((c) => [`${c.name}, ${c.by}, ${c.when}`])),
      h(3, 'Studying next'),
      p("AI governance and risk: NIST AI RMF, the EU AI Act, ISO/IEC 42001 and India's DPDP Act."),
    ),
    section('answers', h(2, 'Answers'), ...answers.flatMap((a) => [h(3, a.q), p(...a.a)])),
    section('contact', ...contactBlocks()),
  ];
}

export function caseBlocks(c: Case): Block[] {
  const out: Block[] = [
    p({ text: 'All work', href: '/#work' }),
    h(1, c.name),
    p(`${c.kind}, ${c.field}`),
    p(c.lede),
    ul(c.meta.map(([k, v]) => [`${k}: ${v}`])),
  ];
  const img = caseImage(c);
  if (img) out.push({ t: 'figure', src: img.src, alt: img.alt, width: img.width, height: img.height, caption: c.imageCaption });
  else if (c.imageCaption) out.push(p(c.imageCaption));
  out.push(section('problem', h(2, 'The problem'), ...c.problem.map((x) => p(x))));
  out.push(
    section('flow', h(2, c.flow.title), p(c.flow.caption), ul(c.flow.steps.map((s) => [`${s.name}: ${s.detail}`]), true)),
  );
  out.push(section('built', h(2, 'What I built'), ...c.built.flatMap((b) => [h(3, b.title), p(b.body)])));
  out.push(section('decisions', h(2, 'Decisions'), ...c.decision.flatMap((d) => [h(3, d.title), p(d.body)])));
  if (c.figures) {
    out.push(
      section(
        'results',
        h(2, 'Results'),
        p(c.figures.source, '.'),
        ul(c.figures.items.map((f) => [`${f.value} ${f.label}${f.note ? `. ${f.note}` : ''}`])),
      ),
    );
  }
  if (c.status) out.push(section('status', h(2, 'Status'), p(c.status)));
  if (c.quote) out.push({ t: 'quote', text: c.quote.text, by: c.quote.by });
  if (c.learned?.length) out.push(section('learned', h(2, 'What I learned'), ul(c.learned.map((x) => [x]))));
  if (c.next?.length) out.push(section('next', h(2, 'What comes next'), ul(c.next.map((x) => [x]))));
  out.push(section('stack', h(2, 'Stack'), p(c.stack.join(', '))));
  if (c.links.length) out.push(section('links', h(2, 'Links'), ul(c.links.map((l) => [{ text: l.label, href: l.href }]))));
  out.push(section('more', h(2, 'More case studies'), caseLinks(c), p({ text: `${NAME}, front page`, href: '/' })));
  out.push(section('contact', ...contactBlocks()));
  return out;
}

export function notFoundBlocks(): Block[] {
  return [
    h(1, 'Misprint'),
    p('404. Nothing was printed at this address.'),
    p({ text: 'Back to the front page', href: '/' }),
    h(2, 'Case studies'),
    caseLinks(),
    ...contactBlocks(),
  ];
}

/* ---------- Renderers ---------- */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const external = (href: string) => /^https?:\/\//.test(href);

function inlineHtml(parts: Inline[]) {
  return parts
    .map((x) =>
      typeof x === 'string'
        ? esc(x)
        : `<a href="${esc(x.href)}"${external(x.href) ? ' rel="noopener"' : ''}>${esc(x.text)}</a>`,
    )
    .join('');
}

export function toHtml(blocks: Block[]): string {
  return blocks
    .map((b): string => {
      switch (b.t) {
        case 'h':
          return `<h${b.level}${b.id ? ` id="${b.id}"` : ''}>${esc(b.text)}</h${b.level}>`;
        case 'p':
          return `<p>${inlineHtml(b.parts)}</p>`;
        case 'ul': {
          const tag = b.ordered ? 'ol' : 'ul';
          return `<${tag}>${b.items.map((i) => `<li>${inlineHtml(i)}</li>`).join('')}</${tag}>`;
        }
        case 'quote':
          return `<figure><blockquote><p>${esc(b.text)}</p></blockquote><figcaption>${esc(b.by)}</figcaption></figure>`;
        case 'figure': {
          const size = b.width && b.height ? ` width="${b.width}" height="${b.height}"` : '';
          const cap = b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : '';
          return `<figure><img src="${esc(b.src)}" alt="${esc(b.alt)}"${size} loading="lazy" decoding="async" />${cap}</figure>`;
        }
        case 'section':
          return `<section${b.id ? ` id="${b.id}"` : ''}>${toHtml(b.blocks)}</section>`;
      }
    })
    .join('\n');
}

/** Markdown, with root-relative links made absolute so the text stands alone. */
export function toMarkdown(blocks: Block[], absolute: (href: string) => string, depth = 0): string {
  const inline = (parts: Inline[]) =>
    parts.map((x) => (typeof x === 'string' ? x : `[${x.text}](${x.href.startsWith('/') ? absolute(x.href) : x.href})`)).join('');
  return blocks
    .map((b): string => {
      switch (b.t) {
        case 'h':
          return `${'#'.repeat(Math.min(6, b.level + depth))} ${b.text}`;
        case 'p':
          return inline(b.parts);
        case 'ul':
          return b.items.map((i, n) => `${b.ordered ? `${n + 1}.` : '-'} ${inline(i)}`).join('\n');
        case 'quote':
          return `> ${b.text}\n>\n> ${b.by}`;
        case 'figure': {
          const src = b.src.startsWith('/') ? absolute(b.src) : b.src;
          return `![${b.alt}](${src})${b.caption ? `\n\n${b.caption}` : ''}`;
        }
        case 'section':
          return toMarkdown(b.blocks, absolute, depth);
      }
    })
    .join('\n\n');
}
