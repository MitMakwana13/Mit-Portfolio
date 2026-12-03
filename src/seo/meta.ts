/*
  What each address is called: title, description, canonical URL and social
  card. The build-time prerender (vite.config.ts) and the runtime head
  (src/lib/head.ts) both read from here, so the strings match exactly.
  Pure data, no DOM: it also runs in Node during the build.
*/
import { SITE } from '../data';
import { cases, caseBySlug } from '../cases';
import type { Case } from '../cases';

export const NAME = 'Mit Makwana';
// The resume's own headline: "AI Engineer · Building toward AI leadership (CAIO path) · Surat, India".
export const JOB_TITLE = 'AI Engineer';
export const SUMMARY =
  'AI engineer who turns business problems into AI and software that pays for itself. A home-care agency has run its operations on his system for six months, and he has designed and built seven client websites. He decides where AI is worth it: he costs features before building, keeps people in charge of risky decisions, and reports results honestly. Working toward AI leadership, with Chief AI Officer as the long-term goal.';

export const HOME_TITLE = 'Mit Makwana, AI Engineer · AI and software that pays for itself';
export const HOME_DESCRIPTION =
  'Mit Makwana is an AI engineer in Surat, India, who builds AI and software that pays for itself. His 99 Care OS has run a home-care agency for six months.';

/** A social card or page image. Width and height are left out when they are not known. */
export type PageImage = { url: string; width?: number; height?: number; alt: string };

export const OG_IMAGE: PageImage = { url: `${SITE}/og-image.png`, width: 1200, height: 630, alt: 'Mit Makwana, AI engineer in Surat, printed in blue and pink riso ink' };

/*
  What each case screenshot in public/work/ actually shows, and its real pixel
  size (read from the file). Used for the case page's social card, its Article
  JSON-LD and the image in the prerendered page, so all three agree.
*/
const SCREENSHOTS: Record<string, { width: number; height: number; alt: string }> = {
  '/work/99care.jpg': {
    width: 1440,
    height: 900,
    alt: 'Screenshot of the 99 Care home page: the headline “Healthcare That Comes To Your Home” above Book Appointment and View Services buttons',
  },
  '/work/arc-diamond.jpg': {
    width: 1440,
    height: 900,
    alt: 'Screenshot of the ARC Diamond Jewelry home page: a round brilliant diamond on black above the words “Light, grown.”',
  },
};

/** Alt text for a case's screenshot: what the picture shows, not what the caption says. */
export const caseImageAlt = (c: Pick<Case, 'name' | 'image'>) =>
  (c.image && SCREENSHOTS[c.image]?.alt) || `Screenshot of ${c.name}`;

/** The case's screenshot as a page image (absolute URL), or null when the case has none. */
export function caseImage(c: Case): (PageImage & { src: string }) | null {
  if (!c.image) return null;
  const known = SCREENSHOTS[c.image];
  return { src: c.image, url: abs(c.image), width: known?.width, height: known?.height, alt: caseImageAlt(c) };
}

export type RouteKind = 'home' | 'case' | 'notfound';

export type RouteMeta = {
  kind: RouteKind;
  path: string;
  url: string;
  title: string;
  description: string;
  ogType: 'profile' | 'article' | 'website';
  noindex: boolean;
  /** og:image, twitter:image and the JSON-LD image: the case screenshot, else the site card. */
  image: PageImage;
  case?: Case;
};

/** The canonical address of a path: SITE plus the path, never a trailing slash. */
export const abs = (path: string) => (path === '/' || path === '' ? SITE : `${SITE}${path.startsWith('/') ? path : `/${path}`}`);

export const casePath = (c: Pick<Case, 'slug'>) => `/work/${c.slug}`;

export const caseTitle = (c: Case) => `${c.name}, a case study by ${NAME}`;

/** Every address worth indexing, in sitemap order. */
export const indexablePaths = () => ['/', ...cases.map(casePath)];

/** The robots directive for a route: a 404 is never indexed, but its links are followed. */
export const robotsContent = (m: Pick<RouteMeta, 'noindex'>) =>
  m.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1';

export function routeMeta(rawPath: string): RouteMeta {
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;
  if (path === '/' || path === '') {
    return { kind: 'home', path: '/', url: abs('/'), title: HOME_TITLE, description: HOME_DESCRIPTION, ogType: 'profile', noindex: false, image: OG_IMAGE };
  }
  const m = path.match(/^\/work\/([\w-]+)$/);
  const c = m ? caseBySlug(m[1]) : undefined;
  if (c) {
    return { kind: 'case', path, url: abs(path), title: caseTitle(c), description: c.lede, ogType: 'article', noindex: false, image: caseImage(c) ?? OG_IMAGE, case: c };
  }
  return {
    kind: 'notfound',
    path,
    url: abs(path),
    title: `Not found, ${NAME}`,
    description: 'Nothing was printed at this address. The front page has the work, the case studies and how to reach Mit Makwana.',
    ogType: 'website',
    noindex: true,
    image: OG_IMAGE,
  };
}
