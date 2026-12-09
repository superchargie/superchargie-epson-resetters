import { useEffect } from 'react';
import { type ResetterPackage } from '../data/epsonResetters';
import { resolveRouteSeo } from '../lib/seoMetadata';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertDynamicJsonLd(schema: Record<string, unknown> | null) {
  const id = 'dynamic-route-jsonld';
  const existing = document.getElementById(id);
  if (!schema) {
    if (existing) existing.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema);
}

export function useSeoHead(
  currentPathname: string,
  activeSearchQuery: string,
  allResetters: ResetterPackage[] = []
) {
  useEffect(() => {
    const searchStr =
      currentPathname === '/' && activeSearchQuery.trim()
        ? `?model=${encodeURIComponent(activeSearchQuery.trim())}`
        : window.location.search;

    const resolved = resolveRouteSeo(currentPathname, searchStr, allResetters);

    document.title = resolved.title;
    upsertCanonical(resolved.canonicalUrl);
    upsertMeta('name', 'description', resolved.description);
    upsertMeta('name', 'robots', resolved.robots);
    upsertMeta('property', 'og:type', resolved.ogType);
    upsertMeta('property', 'og:title', resolved.title);
    upsertMeta('property', 'og:description', resolved.description);
    upsertMeta('property', 'og:url', resolved.canonicalUrl);
    upsertMeta('name', 'twitter:title', resolved.title);
    upsertMeta('name', 'twitter:description', resolved.description);
    upsertDynamicJsonLd(resolved.jsonLd);
  }, [currentPathname, activeSearchQuery, allResetters]);
}
