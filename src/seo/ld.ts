/*
  The JSON-LD structured data for each route. The build-time prerender writes
  it into every page's head (src/seo/build.ts), and the runtime head
  (src/lib/head.ts) swaps it in after a client-side route change, so the
  structured data always describes the address in the bar.
  Pure data, no DOM: it also runs in Node during the build.
*/
import { EMAIL, GITHUB, LINKEDIN, SITE, certificates, toolkit } from '../data';
import type { Case } from '../cases';
import { answerText, answers } from './answers';
import { HOME_DESCRIPTION, JOB_TITLE, NAME, OG_IMAGE, SUMMARY } from './meta';
import type { RouteMeta } from './meta';

const PERSON_ID = `${SITE}/#person`;
const WEBSITE_ID = `${SITE}/#website`;

export function person() {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: NAME,
    givenName: 'Mit',
    familyName: 'Makwana',
    jobTitle: JOB_TITLE,
    description: SUMMARY,
    url: SITE,
    email: `mailto:${EMAIL}`,
    image: OG_IMAGE.url,
    address: { '@type': 'PostalAddress', addressLocality: 'Surat', addressRegion: 'Gujarat', addressCountry: 'IN' },
    sameAs: [LINKEDIN, GITHUB],
    // The toolkit, plus the strategy skills the resume lists under AI leadership.
    knowsAbout: [
      ...toolkit.flatMap((t) => t.items),
      'Retrieval-augmented generation',
      'AI ROI and cost modeling',
      'Build vs buy',
      'Human-in-the-loop design',
    ],
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'AURO University' },
    hasCredential: certificates.map((c) => ({
      '@type': 'EducationalOccupationalCredential',
      name: c.name,
      recognizedBy: { '@type': 'Organization', name: c.by },
    })),
  };
}

const website = () => ({
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  url: SITE,
  name: NAME,
  // Google takes the site name shown in results from here; without it a vercel.app site shows as "Vercel".
  alternateName: `${NAME} portfolio`,
  description: HOME_DESCRIPTION,
  inLanguage: 'en',
  publisher: { '@id': PERSON_ID },
});

const faq = () => ({
  '@type': 'FAQPage',
  '@id': `${SITE}/#answers`,
  url: `${SITE}/#answers`,
  mainEntity: answers.map((a) => ({
    '@type': 'Question',
    name: a.q,
    acceptedAnswer: { '@type': 'Answer', text: answerText(a) },
  })),
});

// No datePublished or dateModified: there is no real publication or edit date
// for a case page anywhere in the sources, and an invented one would be worse
// than none.
function caseGraph(c: Case, m: RouteMeta) {
  return [
    {
      '@type': 'Article',
      '@id': `${m.url}#article`,
      headline: m.title,
      name: c.name,
      description: c.lede,
      url: m.url,
      mainEntityOfPage: m.url,
      // The same image as og:image, so the social card and the structured data agree.
      image: m.image.width && m.image.height
        ? { '@type': 'ImageObject', url: m.image.url, width: m.image.width, height: m.image.height, caption: m.image.alt }
        : m.image.url,
      inLanguage: 'en',
      author: { '@id': PERSON_ID },
      publisher: { '@id': PERSON_ID },
      isPartOf: { '@id': WEBSITE_ID },
      about: { '@type': 'CreativeWork', name: c.name, genre: c.kind, description: `${c.kind}, ${c.field}` },
      keywords: c.stack.join(', '),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: NAME, item: SITE },
        { '@type': 'ListItem', position: 2, name: c.name, item: m.url },
      ],
    },
  ];
}

/** Every JSON-LD document for a route, one per <script type="application/ld+json">. */
export function jsonLd(m: RouteMeta): object[] {
  if (m.kind === 'home') {
    return [
      {
        '@context': 'https://schema.org',
        '@graph': [
          person(),
          website(),
          { '@type': 'ProfilePage', '@id': `${SITE}/#profile`, url: SITE, name: m.title, description: m.description, inLanguage: 'en', isPartOf: { '@id': WEBSITE_ID }, mainEntity: { '@id': PERSON_ID } },
        ],
      },
      { '@context': 'https://schema.org', ...faq() },
    ];
  }
  if (m.kind === 'case' && m.case) {
    return [{ '@context': 'https://schema.org', '@graph': [person(), website(), ...caseGraph(m.case, m)] }];
  }
  return [];
}

/** The script body for one JSON-LD document. "<" is escaped so no string inside can close the script tag early. */
export const ldText = (o: object) => JSON.stringify(o).replace(/</g, '\\u003c');
