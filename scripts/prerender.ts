import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RESETTER_CATALOG } from '../src/data/epsonResetters';
import {
  BLOG_ARTICLES,
  CATEGORY_PAGES,
  SEO_LANDING_PAGES,
  getAllUniqueVerifiedModels,
} from '../src/data/seoContent';
import { resolveRouteSeo } from '../src/lib/seoMetadata';
import { injectSeoIntoHtml } from '../src/lib/htmlPrerender';
import { buildAllSitemapEntries, buildSitemapXml } from '../src/lib/sitemapGenerator';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function writeRouteHtml(routePath: string, templateHtml: string) {
  const resolved = resolveRouteSeo(routePath, '', RESETTER_CATALOG);
  const html = injectSeoIntoHtml(templateHtml, resolved);
  const cleanRel = routePath.replace(/^\/+|\/+$/g, '');
  const outDir = cleanRel ? path.join(DIST_DIR, cleanRel) : DIST_DIR;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

function run() {
  const indexHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }

  const templateHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const uniqueModels = getAllUniqueVerifiedModels(RESETTER_CATALOG);

  const routesToPrerender: string[] = [
    '/',
    ...SEO_LANDING_PAGES.map((p) => p.path),
    ...CATEGORY_PAGES.map((c) => c.path),
    '/blog/',
    ...BLOG_ARTICLES.map((a) => a.path),
    ...uniqueModels.map((m) => m.path),
  ];

  for (const route of routesToPrerender) {
    writeRouteHtml(route, templateHtml);
  }

  // Sync static sitemap.xml in public/ and dist/
  const sitemapXml = buildSitemapXml();
  const entries = buildAllSitemapEntries();
  if (fs.existsSync(PUBLIC_DIR)) {
    fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  }
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  console.log(
    `[prerender] Generated ${routesToPrerender.length} static HTML pages (${uniqueModels.length} unique Epson models, ${SEO_LANDING_PAGES.length} landing pages, ${CATEGORY_PAGES.length} category pages, ${BLOG_ARTICLES.length} blog articles) and ${entries.length} sitemap URLs.`
  );
}

run();
