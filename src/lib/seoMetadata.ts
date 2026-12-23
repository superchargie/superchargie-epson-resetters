import {
  ANYDESK_RESET_PRICE_KSH,
  RESETTER_CATALOG,
  RESETTER_PRICE_KSH,
  TOTAL_SUPPORTED_MODELS,
  type ResetterPackage,
} from '../data/epsonResetters.ts';
import {
  BLOG_ARTICLES,
  BRAND_HERO_IMAGE,
  BRAND_LOGO_PATH,
  BRAND_NAME,
  CATEGORY_PAGES,
  SEO_LANDING_PAGES,
  SITE_URL,
  WHATSAPP_NUMBER,
  buildModelPageData,
  findBlogArticleByPath,
  findCategoryByPath,
  findLandingPageByPath,
  findVerifiedModelByQuery,
  findVerifiedModelBySlug,
  getAllUniqueVerifiedModels,
  getModelPath,
  normalizeTrailingPath,
} from '../data/seoContent.ts';

export type ResolvedRouteKind =
  | 'home'
  | 'model'
  | 'category'
  | 'landing'
  | 'blog-index'
  | 'blog-article'
  | 'not-found';

export interface BreadcrumbEntry {
  name: string;
  path: string;
}

export interface ResolvedSeoMeta {
  kind: ResolvedRouteKind;
  statusCode: number;
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'article';
  breadcrumbs: BreadcrumbEntry[];
  jsonLd: Record<string, unknown>;
  prerenderHtml: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildOrganizationSchema() {
  return {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: BRAND_NAME,
    alternateName: ['epsonservice.co.ke', 'epsonservice', 'Epson Service Kenya', 'Epson Service Nairobi'],
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}${BRAND_LOGO_PATH}`,
    },
    telephone: WHATSAPP_NUMBER,
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: WHATSAPP_NUMBER,
      contactType: 'customer service',
      areaServed: ['KE', 'Worldwide'],
      availableLanguage: ['English', 'Swahili'],
    },
    areaServed: [
      { '@type': 'Country', name: 'Kenya' },
      { '@type': 'Place', name: 'Worldwide Digital Download' },
    ],
  };
}

function buildBreadcrumbSchema(breadcrumbs: BreadcrumbEntry[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.name,
      item: `${SITE_URL}${crumb.path}`,
    })),
  };
}

function buildFaqSchema(faqs: { question: string; answer: string }[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

function renderStaticShellHtml(params: {
  h1: string;
  kicker: string;
  lead: string;
  breadcrumbs: BreadcrumbEntry[];
  bodyHtml: string;
  linksHtml?: string;
}): string {
  const crumbHtml = params.breadcrumbs
    .map(
      (c, i) =>
        `<a href="${escapeHtml(c.path)}">${escapeHtml(c.name)}</a>${
          i < params.breadcrumbs.length - 1 ? ' / ' : ''
        }`
    )
    .join('');

  return `
<div class="epsonservice-prerender" style="max-width:1100px;margin:0 auto;padding:24px 16px;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.6;">
  <header style="border-bottom:1px solid #e2e8f0;padding-bottom:16px;margin-bottom:24px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">
    <a href="/" style="font-weight:700;font-size:18px;color:#0f172a;text-decoration:none;">Epson Service</a>
    <nav aria-label="Primary navigation" style="display:flex;flex-wrap:wrap;gap:16px;font-size:14px;">
      <a href="/epson-model-resetters/">Model Resetters</a>
      <a href="/epson-adjustment-program/">Adjustment Program</a>
      <a href="/epson-service-required/">Service Required</a>
      <a href="/epson-reset-service-kenya/">Kenya Reset Service</a>
      <a href="/blog/">Troubleshooting Blog</a>
    </nav>
  </header>
  <nav aria-label="Breadcrumb" style="font-size:13px;color:#64748b;margin-bottom:12px;">${crumbHtml}</nav>
  <main>
    <p style="font-size:12px;color:#475569;margin:0 0 6px 0;">${escapeHtml(params.kicker)}</p>
    <h1 style="font-size:32px;line-height:1.2;margin:0 0 12px 0;">${escapeHtml(params.h1)}</h1>
    <p style="font-size:16px;color:#334155;margin:0 0 24px 0;">${escapeHtml(params.lead)}</p>
    ${params.bodyHtml}
    ${params.linksHtml ? `<section style="margin-top:28px;border-top:1px solid #e2e8f0;padding-top:18px;">${params.linksHtml}</section>` : ''}
  </main>
  <footer style="margin-top:40px;border-top:1px solid #e2e8f0;padding-top:16px;font-size:13px;color:#64748b;">
    <p>Epson Service · Epson Adjustment Programs (KSh ${RESETTER_PRICE_KSH}) &amp; AnyDesk Remote Reset Service (KSh ${ANYDESK_RESET_PRICE_KSH}) · Support: ${WHATSAPP_NUMBER}</p>
  </footer>
</div>`.trim();
}

export function resolveRouteSeo(
  rawPathname: string,
  rawSearch = '',
  catalog: ResetterPackage[] = RESETTER_CATALOG
): ResolvedSeoMeta {
  const pathname = normalizeTrailingPath(rawPathname);
  const searchParams = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
  const queryModel = searchParams.get('model') ?? '';

  // Support legacy /?model=L3210 query links seamlessly while canonicalizing to /epson-l3210-resetter/
  if (pathname === '/' && queryModel.trim()) {
    const matchedByQuery = findVerifiedModelByQuery(queryModel, catalog);
    if (matchedByQuery) {
      const resolvedModel = resolveModelSeo(matchedByQuery.slug, catalog);
      if (resolvedModel) return resolvedModel;
    }
  }

  // 1. Homepage
  if (pathname === '/') {
    const title = 'Epson Service (epsonservice.co.ke) – Resetters & Remote Fix';
    const description = `Epson Service (epsonservice.co.ke): download verified AdjProg resetters for L3210, L3110, L3250, L805 & ${TOTAL_SUPPORTED_MODELS}+ models (KSh ${RESETTER_PRICE_KSH}) or AnyDesk reset (KSh ${ANYDESK_RESET_PRICE_KSH}).`;
    const canonicalUrl = `${SITE_URL}/`;
    const allModels = getAllUniqueVerifiedModels(catalog);

    const homeFaqs = [
      {
        question: 'What is epsonservice.co.ke (Epson Service)?',
        answer:
          'epsonservice.co.ke (Epson Service) is an independent online Epson printer support platform operated by Mwash Cyber in Kenya. It provides verified Epson Adjustment Program (AdjProg) resetters, Service Required troubleshooting guides, and live AnyDesk remote waste ink pad counter resets.',
      },
      {
        question: 'Is Epson Service official Epson or an independent provider?',
        answer:
          'Epson Service (epsonservice.co.ke) is an independent third-party printer maintenance and resetter service operated by Mwash Cyber. Epson and EcoTank are trademarks of Seiko Epson Corporation.',
      },
      {
        question: 'How much does an Epson AdjProg resetter or AnyDesk remote reset cost at Epson Service?',
        answer: `Every standalone Epson Adjustment Program (AdjProg) download with PDF guide is KSh ${RESETTER_PRICE_KSH}. Live technician AnyDesk remote reset service anywhere in Kenya or globally is KSh ${ANYDESK_RESET_PRICE_KSH}.`,
      },
      {
        question: 'How do I fix "A printer\'s ink pad is at the end of its service life" on Epson L3210 or L3110?',
        answer:
          'Connect your Epson printer directly to a Windows PC via USB cable, cancel stuck print jobs, run the matching AdjProg utility as Administrator, select Waste Ink Pad Counter -> Check -> Initialize, then power cycle the printer off for 10 seconds and back on.',
      },
    ];

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationSchema(),
        buildFaqSchema(homeFaqs),
        {
          '@type': 'WebSite',
          name: 'Epson Service',
          alternateName: [
            'epsonservice.co.ke',
            'epsonservice',
            'Epson Service Kenya',
            'Epson Service Nairobi',
            'Epson Resetters by Mwash Cyber',
          ],
          url: canonicalUrl,
          publisher: { '@id': `${SITE_URL}/#organization` },
          description,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${SITE_URL}/?model={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'ProfessionalService',
          name: 'Epson Service – AdjProg Resetters & AnyDesk Remote Support',
          url: canonicalUrl,
          logo: `${SITE_URL}${BRAND_LOGO_PATH}`,
          image: BRAND_HERO_IMAGE,
          telephone: WHATSAPP_NUMBER,
          priceRange: `KES ${RESETTER_PRICE_KSH} - KES ${ANYDESK_RESET_PRICE_KSH}`,
          areaServed: [
            { '@type': 'Country', name: 'Kenya' },
            { '@type': 'Place', name: 'Worldwide Digital Download' },
          ],
        },
        {
          '@type': 'ItemList',
          name: 'Verified Epson Adjustment Program Resetter Series',
          numberOfItems: CATEGORY_PAGES.length,
          itemListElement: CATEGORY_PAGES.map((cat, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: cat.name,
            url: `${SITE_URL}${cat.path}`,
          })),
        },
      ],
    };

    const modelsLinks = allModels
      .map(
        (m) =>
          `<a href="${escapeHtml(m.path)}" style="margin-right:10px;display:inline-block;">Epson ${escapeHtml(
            m.model
          )} Resetter</a>`
      )
      .join(' ');

    const categoriesLinks = CATEGORY_PAGES.map(
      (c) => `<li><a href="${escapeHtml(c.path)}">${escapeHtml(c.name)}</a></li>`
    ).join('');

    const guidesLinks = SEO_LANDING_PAGES.map(
      (p) => `<li><a href="${escapeHtml(p.path)}">${escapeHtml(p.h1)}</a></li>`
    ).join('');

    const articlesLinks = BLOG_ARTICLES.map(
      (a) => `<li><a href="${escapeHtml(a.path)}">${escapeHtml(a.h1)}</a></li>`
    ).join('');

    return {
      kind: 'home',
      statusCode: 200,
      title,
      description,
      canonicalUrl,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      breadcrumbs: [{ name: 'Home', path: '/' }],
      jsonLd,
      prerenderHtml: renderStaticShellHtml({
        h1: 'Epson Service – Reset locked Epson printers back to 0% in minutes',
        kicker: 'epsonservice.co.ke · Independent Epson Adjustment Program Portal · Kenya & Worldwide',
        lead: description,
        breadcrumbs: [{ name: 'Home', path: '/' }],
        bodyHtml: `
          <section>
            <h2>About Epson Service (epsonservice.co.ke)</h2>
            <p>Epson Service at <strong>epsonservice.co.ke</strong> is an independent Epson printer resetter and Service Required troubleshooting hub operated by Mwash Cyber. Access verified offline Windows Adjustment Programs (AdjProg) for ${allModels.length} Epson models or book fast remote assistance over AnyDesk across Nairobi, Kenya, and worldwide.</p>
          </section>
          <section>
            <h2>Epson Resetter Categories</h2>
            <ul>${categoriesLinks}</ul>
          </section>
          <section>
            <h2>Epson Guides &amp; Services</h2>
            <ul>${guidesLinks}</ul>
          </section>
          <section>
            <h2>Epson Troubleshooting Articles</h2>
            <ul>${articlesLinks}</ul>
          </section>
          <section>
            <h2>All Supported Epson Printer Model Pages (${allModels.length})</h2>
            <p>${modelsLinks}</p>
          </section>
          <section>
            <h2>Frequently Asked Questions About Epson Service (epsonservice.co.ke)</h2>
            ${homeFaqs
              .map(
                (f) => `<div><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`
              )
              .join('')}
          </section>
        `,
      }),
    };
  }

  // 2. Dedicated Model Page (/epson-<slug>-resetter/)
  const modelMatch = pathname.match(/^\/epson-([a-z0-9-]+)-resetter\/$/i);
  if (modelMatch) {
    const slugPart = modelMatch[1];
    const resolved = resolveModelSeo(slugPart, catalog);
    if (resolved) return resolved;
  }

  // 3. Category Pages (/category/<slug>/)
  const category = findCategoryByPath(pathname);
  if (category) {
    const categoryModels = getAllUniqueVerifiedModels(catalog).filter(
      (m) => m.pkg.series === category.series
    );
    const breadcrumbs: BreadcrumbEntry[] = [
      { name: 'Home', path: '/' },
      { name: 'Model Resetters', path: '/epson-model-resetters/' },
      { name: category.name, path: category.path },
    ];
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationSchema(),
        buildBreadcrumbSchema(breadcrumbs),
        {
          '@type': 'CollectionPage',
          name: category.h1,
          url: `${SITE_URL}${category.path}`,
          description: category.description,
          publisher: { '@id': `${SITE_URL}/#organization` },
        },
        {
          '@type': 'ItemList',
          name: `Supported ${category.name} Models`,
          numberOfItems: categoryModels.length,
          itemListElement: categoryModels.slice(0, 50).map((m, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `Epson ${m.model} Resetter`,
            url: `${SITE_URL}${m.path}`,
          })),
        },
      ],
    };

    return {
      kind: 'category',
      statusCode: 200,
      title: category.title,
      description: category.description,
      canonicalUrl: `${SITE_URL}${category.path}`,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      breadcrumbs,
      jsonLd,
      prerenderHtml: renderStaticShellHtml({
        h1: category.h1,
        kicker: `Epson Service · ${category.name} · KSh ${RESETTER_PRICE_KSH} / Remote KSh ${ANYDESK_RESET_PRICE_KSH}`,
        lead: category.intro,
        breadcrumbs,
        bodyHtml: `
          <h2>Supported ${escapeHtml(category.name)} Models (${categoryModels.length})</h2>
          <ul>
            ${categoryModels
              .map(
                (m) =>
                  `<li><a href="${escapeHtml(m.path)}">Epson ${escapeHtml(
                    m.model
                  )} Resetter &amp; Adjustment Program</a></li>`
              )
              .join('')}
          </ul>
        `,
        linksHtml: `<h3>Recommended Troubleshooting Guides</h3><ul>${category.recommendedGuides
          .map((g) => `<li><a href="${escapeHtml(g.path)}">${escapeHtml(g.title)}</a></li>`)
          .join('')}</ul>`,
      }),
    };
  }

  // 4. Core SEO Landing Pages
  const landing = findLandingPageByPath(pathname);
  if (landing) {
    const breadcrumbs: BreadcrumbEntry[] = [
      { name: 'Home', path: '/' },
      { name: landing.h1, path: landing.path },
    ];
    const graph: Record<string, unknown>[] = [
      buildOrganizationSchema(),
      buildBreadcrumbSchema(breadcrumbs),
      buildFaqSchema(landing.faqs),
    ];

    if (landing.schemaType === 'SoftwareApplication') {
      graph.push({
        '@type': 'SoftwareApplication',
        name: landing.h1,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Windows 7, Windows 8, Windows 10, Windows 11',
        softwareRequirements: 'Direct USB 2.0 connection and official Epson printer driver',
        url: `${SITE_URL}${landing.path}`,
        description: landing.description,
        publisher: { '@id': `${SITE_URL}/#organization` },
        offers: {
          '@type': 'Offer',
          price: String(RESETTER_PRICE_KSH),
          priceCurrency: 'KES',
          priceValidUntil: '2027-12-31',
          availability: 'https://schema.org/InStock',
        },
      });
    } else if (landing.schemaType === 'Service') {
      graph.push({
        '@type': 'Service',
        name: landing.h1,
        serviceType: 'Remote Epson Printer Waste Ink Pad Counter Reset',
        provider: { '@id': `${SITE_URL}/#organization` },
        url: `${SITE_URL}${landing.path}`,
        description: landing.description,
        areaServed: [
          { '@type': 'Country', name: 'Kenya' },
          { '@type': 'City', name: 'Nairobi' },
        ],
        offers: {
          '@type': 'Offer',
          price: String(ANYDESK_RESET_PRICE_KSH),
          priceCurrency: 'KES',
          priceValidUntil: '2027-12-31',
          availability: 'https://schema.org/InStock',
        },
      });
    }

    const sectionsHtml = landing.sections
      .map(
        (sec) =>
          `<section><h2>${escapeHtml(sec.heading)}</h2>${sec.paragraphs
            .map((p) => `<p>${escapeHtml(p)}</p>`)
            .join('')}${
            sec.bullets
              ? `<ul>${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
              : ''
          }</section>`
      )
      .join('');

    const faqsHtml = `<section><h2>Frequently Asked Questions</h2>${landing.faqs
      .map(
        (f) => `<div><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`
      )
      .join('')}</section>`;

    const modelDirectoryHtml =
      landing.slug === 'epson-model-resetters'
        ? `<section><h2>All Supported Epson Printer Models</h2><p>${getAllUniqueVerifiedModels(
            catalog
          )
            .map(
              (m) =>
                `<a href="${escapeHtml(m.path)}" style="margin-right:10px;display:inline-block;">Epson ${escapeHtml(
                  m.model
                )}</a>`
            )
            .join(' ')}</p></section>`
        : `<section><h2>Featured Epson Model Pages</h2><p>${landing.featuredModels
            .map(
              (m) =>
                `<a href="${escapeHtml(getModelPath(m))}" style="margin-right:10px;">Epson ${escapeHtml(
                  m
                )} Resetter</a>`
            )
            .join(' ')}</p></section>`;

    return {
      kind: 'landing',
      statusCode: 200,
      title: landing.title,
      description: landing.description,
      canonicalUrl: `${SITE_URL}${landing.path}`,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      breadcrumbs,
      jsonLd: { '@context': 'https://schema.org', '@graph': graph },
      prerenderHtml: renderStaticShellHtml({
        h1: landing.h1,
        kicker: landing.kicker,
        lead: landing.lead,
        breadcrumbs,
        bodyHtml: `${sectionsHtml}${modelDirectoryHtml}${faqsHtml}`,
        linksHtml: `<h3>Related Epson Service Guides</h3><ul>${landing.relatedLinks
          .map((l) => `<li><a href="${escapeHtml(l.path)}">${escapeHtml(l.label)}</a></li>`)
          .join('')}</ul>`,
      }),
    };
  }

  // 5. Blog Index (/blog/)
  if (pathname === '/blog/') {
    const breadcrumbs: BreadcrumbEntry[] = [
      { name: 'Home', path: '/' },
      { name: 'Epson Troubleshooting Blog', path: '/blog/' },
    ];
    const title = 'Epson Reset & Troubleshooting Blog | Epson Service';
    const description =
      'Step-by-step guides on fixing Epson Service Required errors, Error E-11, blinking red lights, waste ink pad counters & Adjustment Programs.';
    return {
      kind: 'blog-index',
      statusCode: 200,
      title,
      description,
      canonicalUrl: `${SITE_URL}/blog/`,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      breadcrumbs,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          buildOrganizationSchema(),
          buildBreadcrumbSchema(breadcrumbs),
          {
            '@type': 'Blog',
            name: 'Epson Service Support & Troubleshooting Blog',
            url: `${SITE_URL}/blog/`,
            publisher: { '@id': `${SITE_URL}/#organization` },
            description,
            blogPost: BLOG_ARTICLES.map((a) => ({
              '@type': 'BlogPosting',
              headline: a.h1,
              url: `${SITE_URL}${a.path}`,
              datePublished: a.publishedDate,
              dateModified: a.updatedDate,
            })),
          },
        ],
      },
      prerenderHtml: renderStaticShellHtml({
        h1: 'Epson Printer Reset & Troubleshooting Blog',
        kicker: 'Epson Service Technical Guides · EcoTank · Waste Ink Counters · AdjProg',
        lead: description,
        breadcrumbs,
        bodyHtml: `<ul>${BLOG_ARTICLES.map(
          (a) =>
            `<li><a href="${escapeHtml(a.path)}"><strong>${escapeHtml(
              a.title
            )}</strong></a> — ${escapeHtml(a.excerpt)}</li>`
        ).join('')}</ul>`,
      }),
    };
  }

  // 6. Blog Article (/blog/<slug>/)
  const article = findBlogArticleByPath(pathname);
  if (article) {
    const breadcrumbs: BreadcrumbEntry[] = [
      { name: 'Home', path: '/' },
      { name: 'Blog', path: '/blog/' },
      { name: article.title, path: article.path },
    ];
    const wordCount = article.sections.reduce(
      (sum, s) =>
        sum +
        s.heading.split(/\s+/).length +
        s.paragraphs.join(' ').split(/\s+/).filter(Boolean).length,
      article.h1.split(/\s+/).length
    );

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationSchema(),
        buildBreadcrumbSchema(breadcrumbs),
        buildFaqSchema(article.faqs),
        {
          '@type': 'Article',
          headline: article.h1,
          description: article.description,
          articleSection: article.category,
          inLanguage: 'en',
          wordCount,
          datePublished: article.publishedDate,
          dateModified: article.updatedDate,
          author: { '@id': `${SITE_URL}/#organization` },
          publisher: { '@id': `${SITE_URL}/#organization` },
          mainEntityOfPage: `${SITE_URL}${article.path}`,
          image: BRAND_HERO_IMAGE,
        },
      ],
    };

    const articleFaqsHtml = `<section><h2>Frequently Asked Questions</h2>${article.faqs
      .map(
        (f) => `<div><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`
      )
      .join('')}</section>`;

    return {
      kind: 'blog-article',
      statusCode: 200,
      title: article.seoTitle,
      description: article.description,
      canonicalUrl: `${SITE_URL}${article.path}`,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'article',
      breadcrumbs,
      jsonLd,
      prerenderHtml: renderStaticShellHtml({
        h1: article.h1,
        kicker: `${article.category} · Updated ${article.updatedDate} · ${article.readTime}`,
        lead: article.excerpt,
        breadcrumbs,
        bodyHtml: `${article.sections
          .map(
            (s) =>
              `<section><h2>${escapeHtml(s.heading)}</h2>${s.paragraphs
                .map((p) => `<p>${escapeHtml(p)}</p>`)
                .join('')}</section>`
          )
          .join('')}<section><h2>Compatible Epson Model Pages</h2><p>${article.featuredModels
          .map(
            (m) =>
              `<a href="${escapeHtml(getModelPath(m))}" style="margin-right:10px;">Epson ${escapeHtml(
                m
              )} Resetter</a>`
          )
          .join(' ')}</p></section>${articleFaqsHtml}`,
        linksHtml: `<h3>Related Guides &amp; Services</h3><ul>${article.relatedLinks
          .map((l) => `<li><a href="${escapeHtml(l.path)}">${escapeHtml(l.label)}</a></li>`)
          .join('')}</ul>`,
      }),
    };
  }

  // 7. Unknown / 404 route
  return {
    kind: 'not-found',
    statusCode: 404,
    title: 'Page Not Found | Epson Service',
    description:
      'The requested Epson printer page was not found. Browse all verified Epson resetters and troubleshooting guides at Epson Service.',
    canonicalUrl: `${SITE_URL}/`,
    robots: 'noindex, follow',
    ogType: 'website',
    breadcrumbs: [{ name: 'Home', path: '/' }],
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [buildOrganizationSchema()],
    },
    prerenderHtml: renderStaticShellHtml({
      h1: 'Page Not Found',
      kicker: 'Epson Service',
      lead: 'Explore our full catalog of verified Epson printer model resetters and troubleshooting guides.',
      breadcrumbs: [{ name: 'Home', path: '/' }],
      bodyHtml: `<p><a href="/">Return to Epson Service Home</a> · <a href="/epson-model-resetters/">Browse All Supported Epson Models</a></p>`,
    }),
  };
}

function resolveModelSeo(
  slugPart: string,
  catalog: ResetterPackage[]
): ResolvedSeoMeta | null {
  const entry = findVerifiedModelBySlug(slugPart, catalog);
  if (!entry) return null;

  const data = buildModelPageData(entry, catalog);
  const { pkg } = entry;
  const breadcrumbs: BreadcrumbEntry[] = [
    { name: 'Home', path: '/' },
    { name: data.categoryMeta.name, path: data.categoryMeta.path },
    { name: `Epson ${entry.model} Resetter`, path: entry.path },
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationSchema(),
      buildBreadcrumbSchema(breadcrumbs),
      buildFaqSchema(data.faqs),
      {
        '@type': 'HowTo',
        name: `How to Reset Epson ${entry.model} Waste Ink Pad Counter`,
        description: `Step-by-step instructions to reset Service Required and waste ink pad counters on an Epson ${entry.model} printer using ${pkg.title}.`,
        totalTime: 'PT3M',
        tool: [
          { '@type': 'HowToTool', name: `${pkg.osSupport} PC` },
          { '@type': 'HowToTool', name: 'Direct USB 2.0 Printer Cable' },
          { '@type': 'HowToTool', name: `${pkg.title} (AdjProg.exe)` },
        ],
        step: data.usageSteps.map((stepText, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: `Step ${idx + 1}`,
          text: stepText,
        })),
      },
      {
        '@type': 'SoftwareApplication',
        name: `Epson ${entry.model} Adjustment Program (AdjProg)`,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: pkg.osSupport,
        softwareRequirements: `${pkg.connection}, ${pkg.osSupport}, official Epson printer driver`,
        featureList: pkg.countersSupported.join(', '),
        url: data.canonicalUrl,
        description: data.description,
        publisher: { '@id': `${SITE_URL}/#organization` },
        offers: {
          '@type': 'Offer',
          price: String(pkg.priceKsh),
          priceCurrency: 'KES',
          priceValidUntil: '2027-12-31',
          availability: 'https://schema.org/InStock',
          url: data.canonicalUrl,
        },
      },
      {
        '@type': 'Product',
        name: `Epson ${entry.model} Waste Ink Pad Resetter (AdjProg)`,
        image: BRAND_HERO_IMAGE,
        sku: `EPSONSERVICE-${entry.slug.toUpperCase()}`,
        mpn: entry.model,
        description: data.description,
        brand: { '@type': 'Brand', name: 'Epson Service' },
        category: data.categoryMeta.name,
        url: data.canonicalUrl,
        offers: {
          '@type': 'Offer',
          price: String(pkg.priceKsh),
          priceCurrency: 'KES',
          priceValidUntil: '2027-12-31',
          availability: 'https://schema.org/InStock',
          url: data.canonicalUrl,
          seller: { '@id': `${SITE_URL}/#organization` },
        },
      },
    ],
  };

  return {
    kind: 'model',
    statusCode: 200,
    title: data.title,
    description: data.description,
    canonicalUrl: data.canonicalUrl,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    ogType: 'website',
    breadcrumbs,
    jsonLd,
    prerenderHtml: renderStaticShellHtml({
      h1: data.h1,
      kicker: `Epson Service · ${data.subtitle} · KSh ${pkg.priceKsh} Download / KSh ${pkg.remoteResetKsh} Remote Reset`,
      lead: data.description,
      breadcrumbs,
      bodyHtml: `
        <section>
          <h2>Compatible Epson ${escapeHtml(entry.model)} Adjustment Program Details</h2>
          <p>${escapeHtml(pkg.notes)}</p>
          <ul>
            <li><strong>Matched Package:</strong> ${escapeHtml(pkg.title)}</li>
            <li><strong>Operating System:</strong> ${escapeHtml(pkg.osSupport)}</li>
            <li><strong>Connection Required:</strong> ${escapeHtml(pkg.connection)} (USB Cable)</li>
            <li><strong>Supported Counters:</strong> ${escapeHtml(pkg.countersSupported.join(', '))}</li>
            <li><strong>Typical Error Symptom:</strong> ${escapeHtml(data.symptomSummary)}</li>
            <li><strong>Download &amp; Service Options:</strong> Self-service AdjProg + PDF Guide (KSh ${pkg.priceKsh}) or Live AnyDesk Remote Reset (KSh ${pkg.remoteResetKsh})</li>
          </ul>
        </section>
        <section>
          <h2>How to Reset Epson ${escapeHtml(entry.model)} Waste Ink Pad Counter</h2>
          <ol>${data.usageSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
        </section>
        <section>
          <h2>Epson ${escapeHtml(entry.model)} Service Required Troubleshooting</h2>
          <ul>${data.troubleshootingTips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
        </section>
        <section>
          <h2>Epson ${escapeHtml(entry.model)} Frequently Asked Questions</h2>
          ${data.faqs
            .map(
              (f) => `<div><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`
            )
            .join('')}
        </section>
        <section>
          <h2>Related Verified Epson Models</h2>
          <p>${data.relatedModels
            .map(
              (m) =>
                `<a href="${escapeHtml(m.path)}" style="margin-right:10px;">Epson ${escapeHtml(
                  m.model
                )} Resetter</a>`
            )
            .join(' ')}</p>
        </section>
      `,
      linksHtml: `<h3>Helpful Epson Service Resources</h3><ul>
        <li><a href="/epson-adjustment-program/">Epson Adjustment Program Guide</a></li>
        <li><a href="/epson-service-required/">Fix Epson Service Required Error</a></li>
        <li><a href="/epson-waste-ink-pad-reset/">Waste Ink Pad Counter Reset</a></li>
        <li><a href="/epson-reset-service-kenya/">Epson Reset Service Kenya (AnyDesk)</a></li>
        <li><a href="/epson-model-resetters/">Browse All Supported Epson Models</a></li>
      </ul>`,
    }),
  };
}
