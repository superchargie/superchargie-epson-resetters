import { RESETTER_CATALOG } from '../data/epsonResetters.ts';
import {
  BLOG_ARTICLES,
  CATEGORY_PAGES,
  LAST_MODIFIED_DATE,
  SEO_LANDING_PAGES,
  SITE_URL,
  getAllUniqueVerifiedModels,
  getModelPath,
  normalizeModelSlugPart,
} from '../data/seoContent.ts';

export interface SitemapUrlEntry {
  loc: string;
  lastmod: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

const FLAGSHIP_MODEL_SLUGS = new Set([
  'l3210',
  'l3250',
  'l3110',
  'l3150',
  'l805',
  'l1800',
  'l4150',
  'l4160',
  'l5190',
  'l5290',
  'l8050',
  'l18050',
  'l3251',
  'l3260',
  'l1210',
  'm200',
  'et-2720',
]);

function xmlEscape(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildAllSitemapEntries(extraModels: string[] = []): SitemapUrlEntry[] {
  const entries = new Map<string, SitemapUrlEntry>();

  const addEntry = (entry: SitemapUrlEntry) => {
    if (!entries.has(entry.loc)) {
      entries.set(entry.loc, entry);
    }
  };

  // 1. Homepage
  addEntry({
    loc: `${SITE_URL}/`,
    lastmod: LAST_MODIFIED_DATE,
    changefreq: 'weekly',
    priority: '1.0',
  });

  // 2. SEO Landing Pages
  for (const page of SEO_LANDING_PAGES) {
    addEntry({
      loc: `${SITE_URL}${page.path}`,
      lastmod: LAST_MODIFIED_DATE,
      changefreq: 'weekly',
      priority: page.slug === 'epson-model-resetters' ? '0.95' : '0.90',
    });
  }

  // 3. Category Pages
  for (const category of CATEGORY_PAGES) {
    addEntry({
      loc: `${SITE_URL}${category.path}`,
      lastmod: LAST_MODIFIED_DATE,
      changefreq: 'weekly',
      priority: '0.90',
    });
  }

  // 4. Blog Index + Articles
  addEntry({
    loc: `${SITE_URL}/blog/`,
    lastmod: LAST_MODIFIED_DATE,
    changefreq: 'weekly',
    priority: '0.85',
  });

  for (const article of BLOG_ARTICLES) {
    addEntry({
      loc: `${SITE_URL}${article.path}`,
      lastmod: article.updatedDate || LAST_MODIFIED_DATE,
      changefreq: 'monthly',
      priority: '0.85',
    });
  }

  // 5. All verified built-in Epson printer models
  const uniqueModels = getAllUniqueVerifiedModels(RESETTER_CATALOG);
  for (const entry of uniqueModels) {
    addEntry({
      loc: `${SITE_URL}${entry.path}`,
      lastmod: LAST_MODIFIED_DATE,
      changefreq: 'monthly',
      priority: FLAGSHIP_MODEL_SLUGS.has(entry.slug) ? '0.95' : '0.85',
    });
  }

  // 6. Any live custom verified models from Firestore
  for (const rawModel of extraModels) {
    const clean = rawModel.trim();
    const slug = normalizeModelSlugPart(clean);
    if (!clean || !slug) continue;
    addEntry({
      loc: `${SITE_URL}${getModelPath(clean)}`,
      lastmod: LAST_MODIFIED_DATE,
      changefreq: 'monthly',
      priority: FLAGSHIP_MODEL_SLUGS.has(slug) ? '0.95' : '0.85',
    });
  }

  return Array.from(entries.values());
}

export function buildSitemapXml(extraModels: string[] = []): string {
  const entries = buildAllSitemapEntries(extraModels);
  const urlNodes = entries
    .map(
      (entry) => `  <url>
    <loc>${xmlEscape(entry.loc)}</loc>
    <lastmod>${xmlEscape(entry.lastmod)}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>
`;
}

export async function fetchLiveFirestoreExtraModels(config: {
  projectId?: string;
  firestoreDatabaseId?: string;
}): Promise<string[]> {
  const projectId = config.projectId?.trim();
  const databaseId = config.firestoreDatabaseId?.trim() || '(default)';
  if (!projectId) return [];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(databaseId)}/documents/resetters?pageSize=200`;

    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      documents?: Array<{
        fields?: {
          allSupportedModels?: {
            arrayValue?: { values?: Array<{ stringValue?: string }> };
          };
        };
      }>;
    };

    const models: string[] = [];
    for (const doc of data.documents ?? []) {
      const vals = doc.fields?.allSupportedModels?.arrayValue?.values ?? [];
      for (const v of vals) {
        if (typeof v.stringValue === 'string' && v.stringValue.trim()) {
          models.push(v.stringValue.trim());
        }
      }
    }
    return models;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
