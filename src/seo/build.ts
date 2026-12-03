/*
  Build-time only: everything the prerender writes into dist/. Head tags,
  JSON-LD, the static page inside #root, and the sitemap, robots and llms
  files. Pure string work; vite.config.ts does the file reading and writing.
*/
import { EMAIL, GITHUB, LINKEDIN, RESUME, SITE, work } from '../data';
import { cases } from '../cases';
import { caseBlocks, homeBlocks, notFoundBlocks, toHtml, toMarkdown } from './content';
import { jsonLd, ldText } from './ld';
import { JOB_TITLE, NAME, SUMMARY, abs, casePath, indexablePaths, robotsContent, routeMeta } from './meta';
import type { RouteMeta } from './meta';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- Head ---------- */

export function headTags(m: RouteMeta): string {
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    `<meta name="author" content="${NAME}" />`,
    `<meta name="robots" content="${robotsContent(m)}" />`,
  ];
  // A 404 is served at every unknown address, so it has no single canonical home.
  if (!m.noindex) tags.push(`<link rel="canonical" href="${m.url}" />`);
  tags.push(
    `<meta property="og:site_name" content="${NAME}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:type" content="${m.ogType}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
  );
  if (!m.noindex) tags.push(`<meta property="og:url" content="${m.url}" />`);
  // The case screenshot on a case page, the site card everywhere else.
  const img = m.image;
  tags.push(`<meta property="og:image" content="${esc(img.url)}" />`);
  if (img.width && img.height) {
    tags.push(`<meta property="og:image:width" content="${img.width}" />`, `<meta property="og:image:height" content="${img.height}" />`);
  }
  tags.push(`<meta property="og:image:alt" content="${esc(img.alt)}" />`);
  if (m.ogType === 'profile') {
    tags.push(`<meta property="profile:first_name" content="Mit" />`, `<meta property="profile:last_name" content="Makwana" />`);
  }
  if (m.case) {
    tags.push(`<meta property="article:author" content="${SITE}" />`);
    m.case.stack.forEach((s) => tags.push(`<meta property="article:tag" content="${esc(s)}" />`));
  }
  tags.push(
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
    `<meta name="twitter:image" content="${esc(img.url)}" />`,
    `<meta name="twitter:image:alt" content="${esc(img.alt)}" />`,
  );
  if (!m.noindex) tags.push(`<meta name="twitter:url" content="${m.url}" />`);
  tags.push(`<link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt" />`);
  return tags.join('\n    ');
}

/* ---------- Structured data ---------- */

export { jsonLd, person } from './ld';

const ldScripts = (m: RouteMeta) =>
  jsonLd(m)
    .map((o) => `<script type="application/ld+json">${ldText(o)}</script>`)
    .join('\n    ');

/* ---------- Pages ---------- */

const nav = () =>
  `<nav aria-label="Site"><a href="/">${NAME}</a> <a href="/#work">Work</a> <a href="/#answers">Answers</a> <a href="/#contact">Contact</a> <a href="${RESUME}">Resume</a></nav>`;

export function pageBody(m: RouteMeta): string {
  const blocks = m.kind === 'home' ? homeBlocks() : m.kind === 'case' && m.case ? caseBlocks(m.case) : notFoundBlocks();
  return `<div id="prerender">\n<header>${nav()}</header>\n<main>\n${toHtml(blocks)}\n</main>\n<footer><p>${NAME}, ${JOB_TITLE}, Surat, India. <a href="mailto:${EMAIL}">${EMAIL}</a></p></footer>\n</div>`;
}

const SEO_BLOCK = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/;
const ROOT = /<div id="root">[\s\S]*?<\/div>(?=\s*<script|\s*<\/body>)/;

const headBlock = (m: RouteMeta) => `<!-- seo:start -->\n    ${headTags(m)}\n    ${ldScripts(m)}\n    <!-- seo:end -->`;

/** Only the head, for the dev server: React draws the page itself there. */
export function renderHead(template: string, path: string): string {
  return SEO_BLOCK.test(template) ? template.replace(SEO_BLOCK, () => headBlock(routeMeta(path))) : template;
}

/** Turn the built index.html into the page for one route. */
export function renderPage(template: string, path: string): string {
  const m = routeMeta(path);
  if (!SEO_BLOCK.test(template)) throw new Error('index.html is missing the <!-- seo:start --> … <!-- seo:end --> block');
  if (!ROOT.test(template)) throw new Error('index.html is missing <div id="root"></div>');
  return template.replace(SEO_BLOCK, () => headBlock(m)).replace(ROOT, () => `<div id="root">${pageBody(m)}</div>`);
}

export const NOT_FOUND_PATH = '/404';

/** Every page the build writes, as [file inside dist, route path]. */
export function pages(): [string, string][] {
  return [['index.html', '/'], ...cases.map((c): [string, string] => [`work/${c.slug}.html`, casePath(c)]), ['404.html', NOT_FOUND_PATH]];
}

/* ---------- Crawler files ---------- */

// No <lastmod>: the pages carry no real modification date, and a build date
// that moves on every deploy tells search engines nothing.
export function sitemap(): string {
  const urls = indexablePaths()
    .map((p) => `  <url>\n    <loc>${abs(p)}</loc>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'Bingbot',
];

export function robots(): string {
  const groups = ['*', ...AI_BOTS].map((ua) => `User-agent: ${ua}\nAllow: /`).join('\n\n');
  return `# Everyone is welcome to read and cite this site, search and AI crawlers included.\n${groups}\n\nSitemap: ${SITE}/sitemap.xml\n`;
}

export function llms(): string {
  const lines = [
    `# ${NAME}`,
    '',
    `> ${NAME} is an AI engineer in Surat, India, who turns business problems into AI and software that pays for itself. He builds real systems end to end, and is working toward AI leadership, with Chief AI Officer as the long-term goal.`,
    '',
    SUMMARY.replace(/^AI engineer who turns business problems into AI and software that pays for itself\. /, '').replace(/ Working toward AI leadership.*$/, ''),
    '',
    'Open to full-time and contract roles, available globally. Production numbers on this site come from the production database; simulation results are labelled as simulation.',
    '',
    '## Case studies',
    '',
    ...cases.map((c) => `- [${c.name}](${abs(casePath(c))}): ${c.kind}, ${c.field}. ${c.lede}`),
    '',
    '## About',
    '',
    `- [Portfolio home](${SITE}): who he is, his work, how he decides where AI goes, his log, toolkit and answers to common questions.`,
    `- [Resume (PDF)](${abs(RESUME)}): experience, education, certifications, core stack and selected projects.`,
    `- [Full text of the site](${SITE}/llms-full.txt): the home page and every case study as one markdown file.`,
    '',
    '## Contact',
    '',
    `- [Email](mailto:${EMAIL}): ${EMAIL}.`,
    `- [LinkedIn](${LINKEDIN}): professional profile and messages.`,
    `- [GitHub](${GITHUB}): his code.`,
    '',
    '## Optional',
    '',
    ...work.filter((w) => /^https?:/.test(w.href)).map((w) => `- [${w.name}](${w.href}): ${w.kind}, ${w.field}. ${w.note}`),
    '',
  ];
  return lines.join('\n');
}

export function llmsFull(): string {
  const parts = [
    `# ${NAME}, ${JOB_TITLE}`,
    '',
    `Source: ${SITE}. Every page of the site as markdown. Facts come from his resume (${abs(RESUME)}).`,
    '',
    toMarkdown(homeBlocks(), abs, 1),
    '',
    ...cases.flatMap((c) => ['', '---', '', `URL: ${abs(casePath(c))}`, '', toMarkdown(caseBlocks(c).filter((b, i) => i > 0 && !(b.t === 'section' && (b.id === 'more' || b.id === 'contact'))), abs, 1)]),
    '',
  ];
  return parts.join('\n');
}
