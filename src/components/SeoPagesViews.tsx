import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  MessageCircle,
  Monitor,
} from 'lucide-react';
import {
  ANYDESK_RESET_PRICE_KSH,
  RESETTER_PRICE_KSH,
  type ResetterPackage,
} from '../data/epsonResetters';
import {
  BLOG_ARTICLES,
  CATEGORY_PAGES,
  SEO_LANDING_PAGES,
  getAllUniqueVerifiedModels,
  getModelPath,
  type BlogArticleData,
  type CategoryPageMeta,
  type SeoLandingPageData,
} from '../data/seoContent';
import { type OrderItemType } from '../types/orders';
import { buildWhatsAppChatUrl } from '../lib/paystack';

interface SharedNavHandlers {
  allResetters: ResetterPackage[];
  onNavigate: (path: string) => void;
  onAddToCart: (
    pkg: ResetterPackage,
    model: string,
    type: OrderItemType,
    openDrawerAfter: boolean
  ) => void;
  onBookInForm: (model: string, mode: OrderItemType) => void;
}

function ModelLinksStrip({
  models,
  onNavigate,
  title = 'Supported Epson Model Pages',
}: {
  models: string[];
  onNavigate: (path: string) => void;
  title?: string;
}) {
  if (models.length === 0) return null;
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
      <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">{title}</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {models.map((model) => {
          const path = getModelPath(model);
          return (
            <a
              key={model}
              href={path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(path);
              }}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs font-mono font-semibold text-slate-900 hover:border-[#003399] hover:bg-white hover:text-[#003399] transition-colors"
            >
              <span>Epson {model}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

function ConversionBanner({
  modelHint,
  onNavigate,
  onBookInForm,
}: {
  modelHint?: string;
  onNavigate: (path: string) => void;
  onBookInForm: (model: string, mode: OrderItemType) => void;
}) {
  const waUrl = buildWhatsAppChatUrl(
    modelHint
      ? `Hello Epson Service, I need help with an Epson ${modelHint} waste ink counter reset.`
      : 'Hello Epson Service, I need assistance resetting my Epson printer.'
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
      <div className="max-w-xl">
        <p className="text-xs font-medium text-slate-500">
          Epson Service · Direct Support &amp; Downloads
        </p>
        <h2 className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-slate-900">
          Need Instant Epson Resetter Software or Remote AnyDesk Help?
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Get the verified AdjProg utility + PDF guide for{' '}
          <span className="font-mono font-semibold text-slate-900">KSh {RESETTER_PRICE_KSH}</span>,
          or let an Epson Service technician reset it remotely via AnyDesk for{' '}
          <span className="font-mono font-semibold text-slate-900">
            KSh {ANYDESK_RESET_PRICE_KSH}
          </span>
          .
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => onBookInForm(modelHint || '', 'remote')}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#003399] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#00287A] transition-colors whitespace-nowrap"
        >
          <Monitor className="h-4 w-4" />
          Book Remote Reset
        </button>
        <a
          href="/epson-model-resetters/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/epson-model-resetters/');
          }}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          Find Model Tool
        </a>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-emerald-700 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors whitespace-nowrap"
        >
          <MessageCircle className="h-4 w-4" />
          WhatsApp
        </a>
      </div>
    </section>
  );
}

export function CategoryLandingView({
  category,
  allResetters,
  onNavigate,
  onAddToCart,
  onBookInForm,
}: SharedNavHandlers & { category: CategoryPageMeta }) {
  const packages = allResetters.filter((p) => p.series === category.series);
  const categoryModels = getAllUniqueVerifiedModels(allResetters).filter(
    (m) => m.pkg.series === category.series
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <header className="space-y-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="hover:text-[#003399] hover:underline underline-offset-4"
          >
            Home
          </a>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <a
            href="/epson-model-resetters/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/epson-model-resetters/');
            }}
            className="hover:text-[#003399] hover:underline underline-offset-4"
          >
            Categories
          </a>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-medium text-slate-900">{category.name}</span>
        </nav>

        <h1
          className="font-display font-bold tracking-tight text-slate-900 leading-[1.15] max-w-3xl"
          style={{ fontSize: 'clamp(1.75rem, 3.6vw, 2.75rem)', textWrap: 'balance' }}
        >
          {category.h1}
        </h1>
        <p className="text-sm sm:text-base leading-relaxed text-slate-600 max-w-3xl">
          {category.intro}
        </p>
      </header>

      {/* Packages in Category */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Verified {category.name} Packages ({packages.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {packages.map((pkg) => (
            <article
              key={pkg.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
            >
              <div>
                <p className="text-xs text-slate-500">
                  {pkg.seriesLabel} · {pkg.osSupport}
                </p>
                <h3 className="mt-1.5 text-base sm:text-lg font-bold text-slate-900">{pkg.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{pkg.notes}</p>
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-2">Click a model for its dedicated guide:</p>
                  <div className="flex flex-wrap gap-2">
                    {pkg.allSupportedModels.map((model) => {
                      const path = getModelPath(model);
                      return (
                        <a
                          key={model}
                          href={path}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(path);
                          }}
                          className="font-mono text-xs font-medium text-[#003399] hover:underline underline-offset-4"
                        >
                          Epson {model}
                        </a>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div>
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    KSh {pkg.priceKsh}
                  </span>
                  <p className="text-xs text-slate-500">
                    Resetter · AnyDesk KSh {pkg.remoteResetKsh}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAddToCart(pkg, pkg.primaryModels[0], 'download', true)}
                    className="min-h-[42px] rounded-lg bg-[#003399] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00287A] transition-colors"
                  >
                    Buy KSh {pkg.priceKsh}
                  </button>
                  <a
                    href={getModelPath(pkg.primaryModels[0])}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(getModelPath(pkg.primaryModels[0]));
                    }}
                    className="min-h-[42px] inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:border-[#003399] hover:text-[#003399]"
                  >
                    Open {pkg.primaryModels[0]} Page
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Complete Category Model Directory */}
      <ModelLinksStrip
        models={categoryModels.map((m) => m.model)}
        onNavigate={onNavigate}
        title={`All ${categoryModels.length} Supported ${category.name} Models`}
      />

      {/* Recommended Troubleshooting & Guides */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Recommended Epson Service Guides</h2>
        <div className="flex flex-wrap gap-4 text-xs sm:text-sm font-medium text-[#003399]">
          {category.recommendedGuides.map((g) => (
            <a
              key={g.path}
              href={g.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(g.path);
              }}
              className="hover:underline underline-offset-4"
            >
              {g.title}
            </a>
          ))}
        </div>
      </section>

      <ConversionBanner onNavigate={onNavigate} onBookInForm={onBookInForm} />
    </div>
  );
}

export function SeoLandingPageView({
  page,
  allResetters,
  onNavigate,
  onBookInForm,
}: SharedNavHandlers & { page: SeoLandingPageData }) {
  const [directoryFilter, setDirectoryFilter] = useState('');
  const allUniqueModels = getAllUniqueVerifiedModels(allResetters);
  const filteredDirectory = directoryFilter.trim()
    ? allUniqueModels.filter((m) =>
        m.model.toLowerCase().includes(directoryFilter.trim().toLowerCase())
      )
    : allUniqueModels;

  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <header className="space-y-4 max-w-3xl">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="hover:text-[#003399] hover:underline underline-offset-4"
          >
            Home
          </a>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-medium text-slate-900">{page.h1}</span>
        </nav>

        <p className="text-xs font-medium text-slate-500">{page.kicker}</p>
        <h1
          className="font-display font-bold tracking-tight text-slate-900 leading-[1.15]"
          style={{ fontSize: 'clamp(1.75rem, 3.6vw, 2.75rem)', textWrap: 'balance' }}
        >
          {page.h1}
        </h1>
        <p className="text-sm sm:text-base leading-relaxed text-slate-600">{page.lead}</p>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          {page.primaryCtaTarget === 'remote' ? (
            <button
              type="button"
              onClick={() => onBookInForm('', 'remote')}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#003399] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00287A] transition-colors"
            >
              {page.primaryCtaLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <a
              href={page.primaryCtaTarget === 'models' ? '/epson-model-resetters/' : '/#catalog'}
              onClick={(e) => {
                e.preventDefault();
                if (page.primaryCtaTarget === 'models') {
                  onNavigate('/epson-model-resetters/');
                } else {
                  onNavigate('/');
                  window.setTimeout(() => {
                    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                  }, 60);
                }
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#003399] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00287A] transition-colors"
            >
              {page.primaryCtaLabel}
              <ArrowRight className="h-4 w-4" />
            </a>
          )}
          <a
            href={buildWhatsAppChatUrl('Hello Epson Service, I need help with my Epson printer resetter.')}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-emerald-700 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors"
          >
            <MessageCircle className="h-4 w-4" />
            Chat With Epson Service
          </a>
        </div>
      </header>

      {/* Main Content Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {page.sections.map((section, idx) => (
            <section
              key={idx}
              className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7 space-y-3"
            >
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-sm sm:text-[15px] leading-relaxed text-slate-600">
                  {p}
                </p>
              ))}
              {section.bullets && (
                <ul className="pt-1 space-y-2 text-sm text-slate-700">
                  {section.bullets.map((b, bIdx) => (
                    <li key={bIdx} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {/* Complete Categorized Model Directory on /epson-model-resetters/ */}
          {page.slug === 'epson-model-resetters' && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    All {allUniqueModels.length} Verified Epson Models
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select any model below to open its dedicated resetter download and setup page.
                  </p>
                </div>
                <input
                  type="text"
                  value={directoryFilter}
                  onChange={(e) => setDirectoryFilter(e.target.value)}
                  placeholder="Filter model (e.g. L3250, L805)..."
                  aria-label="Filter supported Epson models"
                  className="w-full sm:w-64 min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#003399] focus:outline-none"
                />
              </div>

              {CATEGORY_PAGES.map((cat) => {
                const catModels = filteredDirectory.filter((m) => m.pkg.series === cat.series);
                if (catModels.length === 0) return null;
                return (
                  <div key={cat.slug} className="border-t border-slate-100 pt-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{cat.name}</h3>
                      <a
                        href={cat.path}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(cat.path);
                        }}
                        className="text-xs font-medium text-[#003399] hover:underline"
                      >
                        View {cat.name} ({catModels.length})
                      </a>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                      {catModels.map((entry) => (
                        <a
                          key={entry.slug}
                          href={entry.path}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate(entry.path);
                          }}
                          className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-mono font-medium text-slate-800 hover:border-[#003399] hover:bg-white hover:text-[#003399] transition-colors"
                        >
                          Epson {entry.model}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Featured Models Strip */}
          {page.slug !== 'epson-model-resetters' && (
            <ModelLinksStrip
              models={page.featuredModels}
              onNavigate={onNavigate}
              title="Popular Compatible Epson Models"
            />
          )}

          {/* FAQs */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {page.faqs.map((faq, idx) => (
                <div key={idx} className="p-5">
                  <h3 className="text-sm sm:text-[15px] font-semibold text-slate-900">
                    {faq.question}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sidebar Links & Categories */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Related Epson Service Guides</h2>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {page.relatedLinks.map((link) => (
                <li key={link.path}>
                  <a
                    href={link.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(link.path);
                    }}
                    className="font-medium text-[#003399] hover:underline underline-offset-4"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Explore All Support Topics</h2>
            <ul className="space-y-2 text-xs text-slate-600">
              {SEO_LANDING_PAGES.filter((p) => p.slug !== page.slug).map((other) => (
                <li key={other.slug}>
                  <a
                    href={other.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(other.path);
                    }}
                    className="hover:text-[#003399] hover:underline underline-offset-4"
                  >
                    {other.h1}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      <ConversionBanner onNavigate={onNavigate} onBookInForm={onBookInForm} />
    </article>
  );
}

export function BlogIndexView({
  onNavigate,
  onBookInForm,
}: {
  onNavigate: (path: string) => void;
  onBookInForm: (model: string, mode: OrderItemType) => void;
}) {
  const [activeCategory, setActiveCategory] = useState('All');
  const categories = ['All', 'Error Fixes', 'Model Guides', 'Diagnostics', 'Tutorials', 'Maintenance Guides', 'Technical Deep Dive'];
  const filtered =
    activeCategory === 'All'
      ? BLOG_ARTICLES
      : BLOG_ARTICLES.filter((a) => a.category === activeCategory);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <header className="space-y-3 max-w-3xl">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="hover:text-[#003399] hover:underline underline-offset-4"
          >
            Home
          </a>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-medium text-slate-900">Blog &amp; Troubleshooting Guides</span>
        </nav>

        <h1
          className="font-display font-bold tracking-tight text-slate-900 leading-[1.15]"
          style={{ fontSize: 'clamp(1.75rem, 3.6vw, 2.75rem)', textWrap: 'balance' }}
        >
          Epson Printer Troubleshooting &amp; Reset Guides
        </h1>
        <p className="text-sm sm:text-base leading-relaxed text-slate-600">
          Step-by-step repair walkthroughs from Epson Service covering Service Required lockouts,
          waste ink pad counter resets, red light diagnostics, and model-specific AdjProg guides.
        </p>
      </header>

      <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-200/70 p-1 w-full sm:w-fit">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === cat
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((article) => (
          <article
            key={article.slug}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6 hover:border-slate-300 transition-colors"
          >
            <div>
              <p className="text-xs text-slate-500">
                {article.category} · {article.readTime} · Updated {article.updatedDate}
              </p>
              <h2 className="mt-2 text-lg font-bold tracking-tight text-slate-900">
                <a
                  href={article.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(article.path);
                  }}
                  className="hover:text-[#003399] transition-colors"
                >
                  {article.title}
                </a>
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{article.excerpt}</p>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2 text-xs font-mono">
                {article.featuredModels.slice(0, 3).map((m) => (
                  <a
                    key={m}
                    href={getModelPath(m)}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(getModelPath(m));
                    }}
                    className="text-slate-600 hover:text-[#003399] hover:underline"
                  >
                    Epson {m}
                  </a>
                ))}
              </div>
              <a
                href={article.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(article.path);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#003399] hover:underline underline-offset-4"
              >
                Read Guide
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        ))}
      </div>

      <ConversionBanner onNavigate={onNavigate} onBookInForm={onBookInForm} />
    </div>
  );
}

export function BlogArticleView({
  article,
  onNavigate,
  onBookInForm,
}: {
  article: BlogArticleData;
  onNavigate: (path: string) => void;
  onBookInForm: (model: string, mode: OrderItemType) => void;
}) {
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-8 space-y-7">
          <header className="space-y-3">
            <nav
              aria-label="Breadcrumb"
              className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
            >
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/');
                }}
                className="hover:text-[#003399] hover:underline underline-offset-4"
              >
                Home
              </a>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <a
                href="/blog/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/blog/');
                }}
                className="hover:text-[#003399] hover:underline underline-offset-4"
              >
                Blog
              </a>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-medium text-slate-900">{article.title}</span>
            </nav>

            <p className="text-xs text-slate-500">
              {article.category} · {article.readTime} · Updated {article.updatedDate} · By Epson
              Service
            </p>
            <h1
              className="font-display font-bold tracking-tight text-slate-900 leading-[1.15]"
              style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.65rem)', textWrap: 'balance' }}
            >
              {article.h1}
            </h1>
            <p className="text-base leading-relaxed text-slate-600">{article.excerpt}</p>
          </header>

          {article.sections.map((section, idx) => (
            <section
              key={idx}
              className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7 space-y-3"
            >
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-sm sm:text-[15px] leading-relaxed text-slate-700">
                  {p}
                </p>
              ))}
            </section>
          ))}

          <ModelLinksStrip
            models={article.featuredModels}
            onNavigate={onNavigate}
            title="Verified Epson Model Pages Mentioned in This Guide"
          />

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Frequently Asked Questions</h2>
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {article.faqs.map((faq, idx) => (
                <div key={idx} className="p-5">
                  <h3 className="text-sm font-semibold text-slate-900">{faq.question}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#003399]" />
              Related Links &amp; Services
            </h2>
            <ul className="space-y-2 text-xs sm:text-sm">
              {article.relatedLinks.map((link) => (
                <li key={link.path}>
                  <a
                    href={link.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(link.path);
                    }}
                    className="font-medium text-[#003399] hover:underline underline-offset-4"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">More Epson Service Guides</h2>
            <ul className="space-y-2 text-xs text-slate-600">
              {BLOG_ARTICLES.filter((a) => a.slug !== article.slug)
                .slice(0, 6)
                .map((other) => (
                  <li key={other.slug}>
                    <a
                      href={other.path}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(other.path);
                      }}
                      className="hover:text-[#003399] hover:underline underline-offset-4"
                    >
                      {other.title}
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        </aside>
      </div>

      <ConversionBanner
        modelHint={article.featuredModels[0]}
        onNavigate={onNavigate}
        onBookInForm={onBookInForm}
      />
    </article>
  );
}
