import type { ResolvedSeoMeta } from './seoMetadata.ts';

function escapeAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectSeoIntoHtml(templateHtml: string, resolved: ResolvedSeoMeta): string {
  let html = templateHtml;

  const titleText = escapeText(resolved.title);
  const descAttr = escapeAttr(resolved.description);
  const canonicalAttr = escapeAttr(resolved.canonicalUrl);
  const robotsAttr = escapeAttr(resolved.robots);
  const titleAttr = escapeAttr(resolved.title);
  const ogTypeAttr = escapeAttr(resolved.ogType);

  html = html.replace(/<title>[^<]*<\/title>/i, () => `<title>${titleText}</title>`);

  html = html.replace(
    /<meta\s+[^>]*?name="description"[^>]*?\/?>/i,
    () => `<meta name="description" content="${descAttr}" />`
  );

  html = html.replace(
    /<meta\s+[^>]*?name="robots"[^>]*?\/?>/i,
    () => `<meta name="robots" content="${robotsAttr}" />`
  );

  html = html.replace(
    /<link\s+[^>]*?rel="canonical"[^>]*?\/?>/i,
    () => `<link rel="canonical" href="${canonicalAttr}" />`
  );

  html = html.replace(
    /<meta\s+[^>]*?property="og:type"[^>]*?\/?>/i,
    () => `<meta property="og:type" content="${ogTypeAttr}" />`
  );

  html = html.replace(
    /<meta\s+[^>]*?property="og:url"[^>]*?\/?>/i,
    () => `<meta property="og:url" content="${canonicalAttr}" />`
  );

  html = html.replace(
    /<meta\s+[^>]*?property="og:title"[^>]*?\/?>/i,
    () => `<meta property="og:title" content="${titleAttr}" />`
  );

  html = html.replace(
    /<meta\s+[^>]*?property="og:description"[^>]*?\/?>/i,
    () => `<meta property="og:description" content="${descAttr}" />`
  );

  html = html.replace(
    /<meta\s+[^>]*?name="twitter:title"[^>]*?\/?>/i,
    () => `<meta name="twitter:title" content="${titleAttr}" />`
  );

  html = html.replace(
    /<meta\s+[^>]*?name="twitter:description"[^>]*?\/?>/i,
    () => `<meta name="twitter:description" content="${descAttr}" />`
  );

  const safeJsonLd = JSON.stringify(resolved.jsonLd).replace(/<\/script/gi, '<\\/script');
  const jsonLdScript = `<script id="dynamic-route-jsonld" type="application/ld+json">${safeJsonLd}</script>`;

  if (/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i.test(html)) {
    html = html.replace(
      /<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i,
      () => jsonLdScript
    );
  } else {
    html = html.replace(/<\/head>/i, () => `  ${jsonLdScript}\n  </head>`);
  }

  const rootReplacement = `<!--app-html-start-->${resolved.prerenderHtml}<!--app-html-end-->`;
  if (/<!--app-html-start-->[\s\S]*?<!--app-html-end-->/.test(html)) {
    html = html.replace(
      /<!--app-html-start-->[\s\S]*?<!--app-html-end-->/,
      () => rootReplacement
    );
  } else {
    html = html.replace(
      /<div\s+id="root"><\/div>/i,
      () => `<div id="root">${rootReplacement}</div>`
    );
  }

  return html;
}
