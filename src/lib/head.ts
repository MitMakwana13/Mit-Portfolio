/*
  Keeps the document head in step with the page after a client-side route
  change: title, description, robots, canonical, the social tags and the
  JSON-LD. The strings come from src/seo/meta.ts and src/seo/ld.ts, the same
  builders the build-time prerender uses, so what a crawler reads in the file
  and what the live page says match.
*/
import { jsonLd, ldText } from '../seo/ld';
import { robotsContent, routeMeta } from '../seo/meta';

function upsertMeta(attr: 'name' | 'property', key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (content === null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.rel = 'canonical';
    document.head.appendChild(el);
  }
  el.href = href;
}

/** Swap the page's ld+json scripts for the new route's, so structured data never outlives its page. */
function replaceJsonLd(docs: object[]) {
  const next = docs.map(ldText);
  const old = Array.from(document.head.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'));
  if (old.length === next.length && old.every((el, i) => el.textContent === next[i])) return;
  old.forEach((el) => el.remove());
  for (const text of next) {
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    el.textContent = text;
    document.head.appendChild(el);
  }
}

export function applyHead(path: string) {
  const m = routeMeta(path);
  const url = m.noindex ? null : m.url;
  document.title = m.title;
  upsertMeta('name', 'description', m.description);
  upsertMeta('name', 'robots', robotsContent(m));
  upsertCanonical(url);
  upsertMeta('property', 'og:type', m.ogType);
  upsertMeta('property', 'og:title', m.title);
  upsertMeta('property', 'og:description', m.description);
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:image', m.image.url);
  upsertMeta('property', 'og:image:width', m.image.width ? String(m.image.width) : null);
  upsertMeta('property', 'og:image:height', m.image.height ? String(m.image.height) : null);
  upsertMeta('property', 'og:image:alt', m.image.alt);
  upsertMeta('name', 'twitter:title', m.title);
  upsertMeta('name', 'twitter:description', m.description);
  upsertMeta('name', 'twitter:url', url);
  upsertMeta('name', 'twitter:image', m.image.url);
  upsertMeta('name', 'twitter:image:alt', m.image.alt);
  replaceJsonLd(jsonLd(m));
}
