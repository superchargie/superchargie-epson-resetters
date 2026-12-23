import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  MessageCircle,
  Monitor,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import { type ResetterPackage } from '../data/epsonResetters';
import {
  buildModelPageData,
  type VerifiedModelEntry,
} from '../data/seoContent';
import { type OrderItemType } from '../types/orders';
import { buildWhatsAppChatUrl } from '../lib/paystack';

interface ModelLandingPageProps {
  entry: VerifiedModelEntry;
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

export function ModelLandingPage({
  entry,
  allResetters,
  onNavigate,
  onAddToCart,
  onBookInForm,
}: ModelLandingPageProps) {
  const [selectedOption, setSelectedOption] = useState<OrderItemType>('download');
  const data = buildModelPageData(entry, allResetters);
  const { pkg, model } = entry;

  const activePrice = selectedOption === 'download' ? pkg.priceKsh : pkg.remoteResetKsh;
  const whatsappHelpUrl = buildWhatsAppChatUrl(
    `Hello Epson Service, I need help resetting my Epson ${model} printer (Waste Ink Counter / Service Required).`
  );

  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-6"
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
          href={data.categoryMeta.path}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(data.categoryMeta.path);
          }}
          className="hover:text-[#003399] hover:underline underline-offset-4"
        >
          {data.categoryMeta.name}
        </a>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <span className="font-medium text-slate-900">Epson {model} Resetter</span>
      </nav>

      {/* Main Two-Column PDP Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Detailed Model Documentation */}
        <div className="lg:col-span-7 space-y-8">
          <header>
            <p className="text-xs font-medium text-slate-500">{data.subtitle}</p>
            <h1
              className="mt-2 font-display font-bold tracking-tight text-slate-900 leading-[1.15]"
              style={{
                fontSize: 'clamp(1.75rem, 3.4vw, 2.75rem)',
                textWrap: 'balance',
              }}
            >
              {data.h1}
            </h1>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600">
              {pkg.notes} Fix Epson {model} Service Required lockouts, alternating red blinking
              lights, and waste ink pad counter overflow safely over USB with verified software or
              live AnyDesk technician assistance from Epson Service.
            </p>
          </header>

          {/* Compatible Program & Supported Functions */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Compatible Epson {model} Adjustment Program Details
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-slate-100 pt-4">
              <div>
                <dt className="text-xs font-medium text-slate-500">Matched Package</dt>
                <dd className="mt-1 font-semibold text-slate-900">{pkg.title}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Operating System</dt>
                <dd className="mt-1 font-medium text-slate-800">{pkg.osSupport}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Connection Required</dt>
                <dd className="mt-1 font-medium text-slate-800">{pkg.connection} (USB Cable)</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Supported Reset Functions</dt>
                <dd className="mt-1 font-medium text-slate-800">
                  {pkg.countersSupported.join(' · ')}
                </dd>
              </div>
            </dl>
            <div className="border-t border-slate-100 pt-4 text-xs sm:text-sm text-slate-600">
              <strong className="text-slate-900">Typical Epson {model} Error Symptom:</strong>{' '}
              {data.symptomSummary}
            </div>
          </section>

          {/* Error Signals & Reset Comparison */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Epson {model} Self-Service AdjProg vs. Remote AnyDesk Reset
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
              {data.hasLcdDisplay
                ? `On the Epson ${model} control panel, a 100% waste ink lockout usually displays Error E-11 or "A printer's ink pad is at the end of its service life". Both options below reset that EEPROM counter cleanly back to 0%.`
                : `Because the Epson ${model} has no LCD screen, a full waste ink counter shows as alternating Ink Drop and Paper red lights while the Power light remains solid. Choose self-service software or live AnyDesk assistance below.`}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Option</th>
                    <th className="py-2 px-3 font-medium">Self-Service AdjProg</th>
                    <th className="py-2 pl-3 font-medium">AnyDesk Remote Reset</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">Price</td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#003399]">
                      KSh {pkg.priceKsh}
                    </td>
                    <td className="py-2.5 pl-3 font-mono font-semibold text-slate-900">
                      KSh {pkg.remoteResetKsh}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">How It Runs</td>
                    <td className="py-2.5 px-3">Download ZIP + PDF guide &amp; run on Windows</td>
                    <td className="py-2.5 pl-3">Epson Service technician resets live via AnyDesk</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">Reuse Limit</td>
                    <td className="py-2.5 px-3">Unlimited offline resets on Windows</td>
                    <td className="py-2.5 pl-3">Complete single-session unlock &amp; check</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">Requirement</td>
                    <td className="py-2.5 px-3" colSpan={2}>
                      {pkg.osSupport} + Direct USB 2.0 Printer Cable (No Wi-Fi)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Step-by-Step Instructions */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              How to Reset Epson {model} Waste Ink Pad Counter
            </h2>
            <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {data.usageSteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-3.5 px-5 py-4">
                  <span className="font-mono text-xs font-bold text-[#003399] mt-0.5 tabular-nums shrink-0">
                    0{idx + 1}.
                  </span>
                  <span className="text-sm leading-relaxed text-slate-700">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Troubleshooting Instructions */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-slate-900">
              <Wrench className="h-4 w-4 text-[#003399] shrink-0" />
              <h2 className="text-lg font-bold tracking-tight">
                Epson {model} Service Required Troubleshooting
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm leading-relaxed text-slate-600">
              {data.troubleshootingTips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-[#003399]">
              <a
                href="/epson-service-required/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/epson-service-required/');
                }}
                className="hover:underline underline-offset-4"
              >
                Full Service Required Guide
              </a>
              <a
                href="/blog/fix-epson-adjprog-communication-error-21000068/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/blog/fix-epson-adjprog-communication-error-21000068/');
                }}
                className="hover:underline underline-offset-4"
              >
                Fix Error 21000068
              </a>
              <a
                href="/blog/epson-error-e-11-ink-pad-end-of-service-life/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/blog/epson-error-e-11-ink-pad-end-of-service-life/');
                }}
                className="hover:underline underline-offset-4"
              >
                Epson Error E-11 Guide
              </a>
              <a
                href="/epson-printer-troubleshooting/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/epson-printer-troubleshooting/');
                }}
                className="hover:underline underline-offset-4"
              >
                LED Blink Diagnostics
              </a>
            </div>
          </section>

          {/* Model FAQs */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Epson {model} Frequently Asked Questions
            </h2>
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {data.faqs.map((faq, idx) => (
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

        {/* Right: Contiguous Purchase & Remote Support Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
            <div className="border-b border-slate-100 pb-4">
              <p className="text-xs font-medium text-slate-500">
                Epson Service · Verified Model Option
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">Epson {model}</h2>
                <span className="font-mono text-xl font-bold text-[#003399] tabular-nums">
                  KSh {activePrice}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setSelectedOption('download')}
                className={`w-full text-left rounded-lg border p-3.5 transition-colors ${
                  selectedOption === 'download'
                    ? 'border-[#003399] bg-[#003399]/[0.04]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Download className="h-4 w-4 text-[#003399]" />
                    Printer Resetter (AdjProg)
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    KSh {pkg.priceKsh}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Instant Windows utility + PDF setup guide for unlimited offline resets.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSelectedOption('remote')}
                className={`w-full text-left rounded-lg border p-3.5 transition-colors ${
                  selectedOption === 'remote'
                    ? 'border-[#003399] bg-[#003399]/[0.04]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Monitor className="h-4 w-4 text-[#003399]" />
                    AnyDesk Remote Reset Service
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    KSh {pkg.remoteResetKsh}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Epson Service technician connects via AnyDesk and resets your Epson {model} live.
                </p>
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => onAddToCart(pkg, model, selectedOption, true)}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#003399] px-5 py-3 text-sm font-semibold text-white hover:bg-[#00287A] transition-colors"
              >
                <ShoppingBag className="h-4 w-4" />
                {selectedOption === 'download'
                  ? `Get Epson ${model} Resetter · KSh ${pkg.priceKsh}`
                  : `Book AnyDesk Remote Reset · KSh ${pkg.remoteResetKsh}`}
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onBookInForm(model, 'remote')}
                  className="min-h-[42px] inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors"
                >
                  Remote Order Form
                </button>
                <a
                  href={whatsappHelpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp Help
                </a>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-500 border-t border-slate-100 pt-3">
              Accepted payments: M-Pesa &amp; Card via Paystack (KES) or WhatsApp support. Purchased
              downloads remain accessible anytime inside your signed-in Epson Service account.
            </p>
          </div>

          {/* Internal Links Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#003399]" />
              Related Epson Guides &amp; Services
            </h3>
            <ul className="space-y-2 text-xs">
              {data.relatedArticles.map((art) => (
                <li key={art.path}>
                  <a
                    href={art.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(art.path);
                    }}
                    className="font-medium text-slate-700 hover:text-[#003399] hover:underline underline-offset-4"
                  >
                    {art.title}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/epson-adjustment-program/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/epson-adjustment-program/');
                  }}
                  className="font-medium text-slate-700 hover:text-[#003399] hover:underline underline-offset-4"
                >
                  Epson Adjustment Program (AdjProg) Overview
                </a>
              </li>
              <li>
                <a
                  href="/epson-reset-service-kenya/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/epson-reset-service-kenya/');
                  }}
                  className="font-medium text-slate-700 hover:text-[#003399] hover:underline underline-offset-4"
                >
                  Epson Printer Reset Service in Kenya &amp; Nairobi
                </a>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Related Supported Epson Models */}
      {data.relatedModels.length > 0 && (
        <section className="mt-12 border-t border-slate-200 pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Related Verified Epson Models
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Other {data.categoryMeta.name} models with dedicated Epson Service resetter pages.
              </p>
            </div>
            <a
              href="/epson-model-resetters/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/epson-model-resetters/');
              }}
              className="text-xs font-semibold text-[#003399] hover:underline underline-offset-4"
            >
              View All Supported Models
            </a>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {data.relatedModels.map((rel) => (
              <a
                key={rel.slug}
                href={rel.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(rel.path);
                }}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-3 hover:border-[#003399] transition-colors"
              >
                <span className="font-mono text-xs font-bold text-slate-900">
                  Epson {rel.model}
                </span>
                <span className="mt-1 text-[11px] text-[#003399]">Resetter &amp; Guide</span>
              </a>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
