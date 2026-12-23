import {
  ANYDESK_RESET_PRICE_KSH,
  RESETTER_CATALOG,
  RESETTER_PRICE_KSH,
  type ResetterPackage,
  type ResetterSeries,
} from './epsonResetters.ts';

export const SITE_URL = 'https://epsonservice.co.ke';
export const BRAND_NAME = 'Epson Service';
export const PORTAL_NAME = 'Epson Service';
export const BRAND_LOGO_PATH = '/assets/aistudio/53a75970-5835-431b-8e2d-48641897183b_7419ff25.png';
export const BRAND_HERO_IMAGE = `${SITE_URL}/src/assets/images/hero_epson_workshop_1795069829394.jpg`;
export const WHATSAPP_NUMBER = '+254707637143';
export const LAST_MODIFIED_DATE = '2026-12-23';

export interface CategoryPageMeta {
  series: Exclude<ResetterSeries, 'all'>;
  slug: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  targetKeywords: string[];
  recommendedGuides: { title: string; path: string }[];
}

export interface SeoLandingSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface SeoLandingPageData {
  slug: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  kicker: string;
  lead: string;
  primaryCtaLabel: string;
  primaryCtaTarget: 'catalog' | 'remote' | 'models';
  schemaType: 'WebPage' | 'SoftwareApplication' | 'Service';
  sections: SeoLandingSection[];
  featuredModels: string[];
  faqs: { question: string; answer: string }[];
  relatedLinks: { label: string; path: string }[];
}

export interface BlogArticleData {
  slug: string;
  path: string;
  title: string;
  seoTitle: string;
  description: string;
  h1: string;
  category: string;
  publishedDate: string;
  updatedDate: string;
  readTime: string;
  excerpt: string;
  featuredModels: string[];
  sections: SeoLandingSection[];
  faqs: { question: string; answer: string }[];
  relatedLinks: { label: string; path: string }[];
}

export interface VerifiedModelEntry {
  model: string;
  slug: string;
  path: string;
  pkg: ResetterPackage;
}

export function normalizeModelSlugPart(model: string): string {
  return model
    .trim()
    .toLowerCase()
    .replace(/^epson\s+/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getModelPath(model: string): string {
  const part = normalizeModelSlugPart(model);
  return `/epson-${part}-resetter/`;
}

export function getModelUrl(model: string): string {
  return `${SITE_URL}${getModelPath(model)}`;
}

export function getAllUniqueVerifiedModels(
  catalog: ResetterPackage[] = RESETTER_CATALOG
): VerifiedModelEntry[] {
  const seen = new Map<string, VerifiedModelEntry>();
  for (const pkg of catalog) {
    for (const rawModel of pkg.allSupportedModels) {
      const model = rawModel.trim();
      if (!model) continue;
      const slug = normalizeModelSlugPart(model);
      if (!slug || seen.has(slug)) continue;
      seen.set(slug, {
        model,
        slug,
        path: `/epson-${slug}-resetter/`,
        pkg,
      });
    }
  }
  return Array.from(seen.values());
}

export function findVerifiedModelBySlug(
  slugPart: string,
  catalog: ResetterPackage[] = RESETTER_CATALOG
): VerifiedModelEntry | null {
  const target = normalizeModelSlugPart(slugPart);
  if (!target) return null;
  const all = getAllUniqueVerifiedModels(catalog);
  return all.find((entry) => entry.slug === target) ?? null;
}

export function findVerifiedModelByQuery(
  rawQuery: string,
  catalog: ResetterPackage[] = RESETTER_CATALOG
): VerifiedModelEntry | null {
  const target = normalizeModelSlugPart(rawQuery);
  if (!target) return null;
  const all = getAllUniqueVerifiedModels(catalog);
  return all.find((entry) => entry.slug === target) ?? null;
}

export const CATEGORY_PAGES: CategoryPageMeta[] = [
  {
    series: 'ecotank-l',
    slug: 'ecotank-l-series',
    path: '/category/ecotank-l-series/',
    name: 'EcoTank L-Series Resetters',
    title: 'Epson EcoTank L-Series Resetters | Epson Service',
    description:
      'Download Epson L-Series AdjProg resetters for L3210, L3250, L3110, L3150, L4160 & L5190 (KSh 300) or book AnyDesk remote reset.',
    h1: 'Epson EcoTank L-Series Resetters & Adjustment Programs',
    intro:
      'Browse verified offline Windows Adjustment Program (AdjProg) tools and AnyDesk remote waste ink pad counter reset services for Epson EcoTank L100 through L6580 series printers in Kenya and worldwide.',
    targetKeywords: [
      'Epson L-Series Resetter',
      'Epson EcoTank Adjustment Program',
      'Epson L3210 L3110 Resetter Kenya',
    ],
    recommendedGuides: [
      { title: 'How to Fix Epson Service Required Error', path: '/blog/how-to-fix-epson-service-required-error/' },
      { title: 'How to Reset Epson L3250', path: '/blog/how-to-reset-epson-l3250/' },
      { title: 'How to Reset Epson L3110', path: '/blog/how-to-reset-epson-l3110/' },
    ],
  },
  {
    series: 'photo-wide',
    slug: 'photo-wide-format',
    path: '/category/photo-wide-format/',
    name: 'Photo & A3 Wide-Format Resetters',
    title: 'Epson Photo & A3 Resetters (L805, L1800) | Epson Service',
    description:
      'Reset waste ink counters on 6-color photo, sublimation, DTF & A3 Epson printers including L805, L1800, L8050, L18050, L14150 & WF-7710.',
    h1: 'Epson Photo & A3 Wide-Format Printer Resetters',
    intro:
      'Dedicated Epson Adjustment Programs for 6-color photo studios, PVC ID card printers, DTF/sublimation presses, and A3+ architectural EcoTank and SureColor units.',
    targetKeywords: [
      'Epson L805 Resetter',
      'Epson L1800 Adjustment Program',
      'Epson A3 Waste Ink Counter Reset',
    ],
    recommendedGuides: [
      { title: 'How to Use Epson Adjustment Program', path: '/blog/how-to-use-epson-adjustment-program/' },
      { title: 'How to Reset Epson Waste Ink Pad Counter', path: '/blog/how-to-reset-epson-waste-ink-pad-counter/' },
    ],
  },
  {
    series: 'monochrome-m',
    slug: 'monochrome-m-series',
    path: '/category/monochrome-m-series/',
    name: 'Monochrome M-Series Resetters',
    title: 'Epson Monochrome M-Series Resetters | Epson Service',
    description:
      'Clear Service Required and waste ink overflow errors on Epson M100, M105, M200, M1100, M1120, M2140, M2170, and M3170 monochrome EcoTank printers.',
    h1: 'Epson Monochrome M-Series Resetters & Maintenance Utilities',
    intro:
      'Office-tested Epson Adjustment Programs for high-volume black-and-white pigment tank printers (M100–M3180) used in cyber cafes, schools, and businesses across Kenya.',
    targetKeywords: [
      'Epson M200 Resetter',
      'Epson M1100 Adjustment Program',
      'Epson M2140 Waste Ink Reset',
    ],
    recommendedGuides: [
      { title: 'Understanding Epson Waste Ink Counter Errors', path: '/blog/understanding-epson-waste-ink-counter-errors/' },
      { title: 'How to Fix Epson Printer Not Printing', path: '/blog/how-to-fix-epson-printer-not-printing/' },
    ],
  },
  {
    series: 'et-wf-legacy',
    slug: 'et-wf-legacy',
    path: '/category/et-wf-legacy/',
    name: 'ET / WorkForce / Stylus / XP Resetters',
    title: 'Epson ET, WorkForce WF, Stylus & XP Resetters | Epson Service',
    description:
      'Verified AdjProg reset tools for imported Epson EcoTank ET-2720/ET-2850, WorkForce WF-2850/WF-4820, Expression XP-2100/XP-4200, and Stylus T60/R290/1390.',
    h1: 'Epson ET-Series, WorkForce WF, Expression XP & Stylus Resetters',
    intro:
      'Compatible Adjustment Programs for imported EU/UK/US EcoTank ET models, WorkForce desktop printers, Expression Home XP models, and classic Stylus Photo printers.',
    targetKeywords: [
      'Epson ET-2720 Resetter',
      'Epson WF-2850 Adjustment Program',
      'Epson Stylus T60 Reset Tool',
    ],
    recommendedGuides: [
      { title: 'Why Is My Epson Printer Blinking Red?', path: '/blog/why-is-my-epson-printer-blinking-red/' },
      { title: 'Epson Reset Service Kenya', path: '/epson-reset-service-kenya/' },
    ],
  },
];

export const SEO_LANDING_PAGES: SeoLandingPageData[] = [
  {
    slug: 'epson-adjustment-program',
    path: '/epson-adjustment-program/',
    title: 'Epson Adjustment Program (AdjProg) Download | Epson Service',
    description: `Learn how Epson Adjustment Program (AdjProg) works and download verified Windows utilities for KSh ${RESETTER_PRICE_KSH}, or book AnyDesk remote reset.`,
    h1: 'Epson Adjustment Program (AdjProg) – Verified Utilities & Usage Guide',
    kicker: 'Epson Maintenance Utility · Windows 7 / 10 / 11 · Direct USB',
    lead:
      'The Epson Adjustment Program (commonly called Epson AdjProg) is a Windows service utility that reads and initializes the internal EEPROM waste ink pad counters, checks printhead error history, and clears Service Required lockouts on supported Epson EcoTank, L-Series, M-Series, Photo, and WorkForce printers.',
    primaryCtaLabel: `Browse AdjProg Packages (KSh ${RESETTER_PRICE_KSH})`,
    primaryCtaTarget: 'catalog',
    schemaType: 'SoftwareApplication',
    sections: [
      {
        heading: 'What Epson AdjProg Does Inside Your Printer',
        paragraphs: [
          'Every time your Epson inkjet printer runs a printhead cleaning cycle, initial ink charge, or borderless photo job, tiny droplets of waste ink are flushed into the rear absorber sponge pads. Firmware tracks these flushes in two main EEPROM values: the Main Pad Counter and the Platen Pad Counter.',
          'Once either counter hits 100%, the printer halts all printing and reports "A printer\'s ink pad is at the end of its service life." Running the exact model-matched Epson Adjustment Program resets those EEPROM counters back to 0% over a direct USB cable so printing resumes immediately.',
        ],
        bullets: [
          'Resets Main pad counter and Platen / Borderless pad counter to 0%',
          'Supports reading current waste ink percentage via Check before initializing',
          'Offline Windows execution with no expiry date or single-use key restrictions',
          'Includes clear PDF instructions from Epson Service for USB port selection and antivirus exclusions',
        ],
      },
      {
        heading: 'Important Requirements Before Downloading Epson AdjProg',
        paragraphs: [
          'Adjustment Program builds are hardware-specific. An L3110 package will not communicate properly with an L3210 or L4160 mainboard because USB product IDs and EEPROM addresses differ across generations.',
          'Always verify the exact model code printed on your printer’s front panel before ordering, connect with a direct USB 2.0 cable (Wi-Fi resets are unsupported by AdjProg), and clear any stuck jobs in the Windows print queue.',
        ],
      },
      {
        heading: 'Epson Adjustment Program in Kenya & Remote Assistance',
        paragraphs: [
          `Epson Service serves home users, schools, cyber cafes, and print bureaus across Nairobi and all of Kenya with instant M-Pesa / Paystack checkout (KSh ${RESETTER_PRICE_KSH} per package) plus live technician AnyDesk remote resets (KSh ${ANYDESK_RESET_PRICE_KSH}) when you prefer hands-free help.`,
        ],
      },
    ],
    featuredModels: ['L3210', 'L3110', 'L3250', 'L4160', 'L5190', 'L805', 'L1800', 'M200'],
    faqs: [
      {
        question: 'Is one Epson Adjustment Program compatible with every Epson printer?',
        answer:
          'No. Each Epson Adjustment Program build only supports a specific family of printer mainboards. Use the model selector or individual printer model page on Epson Service to confirm exact compatibility.',
      },
      {
        question: 'Does Epson AdjProg work on Windows 10 and Windows 11?',
        answer:
          'Yes. All packages listed on Epson Service run on Windows 7, Windows 10, and Windows 11 PCs over a direct USB 2.0 connection when launched as Administrator.',
      },
      {
        question: 'Can Epson Service run the Adjustment Program for me remotely?',
        answer: `Yes. If you do not want to configure antivirus exclusions or USB ports yourself, choose AnyDesk Remote Reset for KSh ${ANYDESK_RESET_PRICE_KSH} and an Epson Service technician will connect and reset the counter live.`,
      },
    ],
    relatedLinks: [
      { label: 'Fix Epson Service Required Error', path: '/epson-service-required/' },
      { label: 'Epson Waste Ink Pad Reset Guide', path: '/epson-waste-ink-pad-reset/' },
      { label: 'How to Use Epson Adjustment Program', path: '/blog/how-to-use-epson-adjustment-program/' },
      { label: 'Remote Epson Reset Service Kenya', path: '/epson-reset-service-kenya/' },
    ],
  },
  {
    slug: 'epson-service-required',
    path: '/epson-service-required/',
    title: 'Fix Epson Service Required Error – Ink Pad Reset Guide',
    description:
      'Fix "A printer\'s ink pad is at the end of its service life" and alternating red blinking lights on Epson EcoTank printers with verified resetters.',
    h1: 'How to Fix the Epson “Service Required” Printer Error',
    kicker: 'Error Diagnostics · Blinking Red Lights · Ink Pad End of Service Life',
    lead:
      'When Epson Status Monitor displays "Service Required — A printer\'s ink pad is at the end of its service life," your printer has reached its factory waste ink counter limit. Learn how to verify the fault and unlock printing safely.',
    primaryCtaLabel: 'Book AnyDesk Remote Fix or Download Tool',
    primaryCtaTarget: 'remote',
    schemaType: 'WebPage',
    sections: [
      {
        heading: 'Symptoms of a Genuine Epson Service Required Lockout',
        paragraphs: [
          'On screenless Epson L-Series printers (such as L110, L120, L210, L310, L360, L380, L1110, L3110, L3150, L3210, and L3250), the power LED stays solid green/blue while both the Ink Drop and Paper red lights blink alternately.',
          'On LCD and touchscreen printers (such as L4160, L5190, L5290, L6190, L850, and WorkForce series), the screen shows "Printer Mode: Service Required" or "An ink pad needs service" and rejects print commands.',
        ],
        bullets: [
          'Alternating Ink and Paper red lights = Waste ink pad counter at 100% (AdjProg fixes this)',
          'All lights flashing rapidly together = Mechanical jam, dirty encoder strip, or carriage fault (inspect hardware first)',
          'Communication Error 21000068 = Stuck Windows print queue, Wi-Fi connection, or wrong USB port selected',
        ],
      },
      {
        heading: 'Step-by-Step Recovery From Service Required',
        paragraphs: [
          'First, verify the message inside Epson Status Monitor 3 on Windows. Next, plug the printer directly into a rear USB port on your Windows PC and cancel any paused print jobs in the spooler.',
          'Finally, run your model-verified Epson Adjustment Program to reset the Main pad counter (and Platen pad counter if supported), then power cycle the printer off for 10 seconds and back on.',
        ],
      },
      {
        heading: 'When Physical Maintenance Is Also Needed',
        paragraphs: [
          'Resetting the counter unlocks your printer electronics immediately, but the sponge pads inside the chassis still hold ink from previous cleanings. After 1–2 software resets, Epson Service recommends washing/replacing the pads or fitting an external waste ink tank bottle.',
        ],
      },
    ],
    featuredModels: ['L3110', 'L3210', 'L3150', 'L3250', 'L380', 'L5190', 'L805', 'M200'],
    faqs: [
      {
        question: 'Why did my Epson printer stop right in the middle of a job with Service Required?',
        answer:
          'Epson firmware checks the waste ink counter after head cleanings and print cycles. As soon as the counter reaches 100%, the firmware locks the carriage and blocks printing until the counter is initialized back to 0%.',
      },
      {
        question: 'Will turning the printer off and on clear Service Required?',
        answer:
          'No. The waste ink percentage is stored in non-volatile EEPROM memory inside the mainboard, so restarting alone will not clear the counter.',
      },
      {
        question: 'Can Epson Service fix Service Required remotely over AnyDesk?',
        answer: `Yes. Book our KSh ${ANYDESK_RESET_PRICE_KSH} AnyDesk Remote Reset if you are on Windows with a USB cable connected and want a technician to clear the error for you.`,
      },
    ],
    relatedLinks: [
      { label: 'Epson Waste Ink Pad Reset Instructions', path: '/epson-waste-ink-pad-reset/' },
      { label: 'Why Is My Epson Printer Blinking Red?', path: '/blog/why-is-my-epson-printer-blinking-red/' },
      { label: 'How to Fix Epson Service Required Error', path: '/blog/how-to-fix-epson-service-required-error/' },
      { label: 'All Supported Epson Printer Models', path: '/epson-model-resetters/' },
    ],
  },
  {
    slug: 'epson-waste-ink-pad-reset',
    path: '/epson-waste-ink-pad-reset/',
    title: 'Epson Waste Ink Pad Counter Reset Guide | Epson Service',
    description:
      'Reset Epson waste ink pad counters (Main & Platen Pad) back to 0% safely on Windows with Check & Initialize instructions and pad maintenance.',
    h1: 'Epson Waste Ink Pad Counter Reset – Complete Software & Maintenance Guide',
    kicker: 'Main Pad Counter · Platen Pad Counter · EEPROM Initialization',
    lead:
      'Learn how Epson waste ink pad counters work, why Main Pad and Platen Pad counters overflow at 100%, and how to initialize them back to 0% safely using verified software or AnyDesk remote support.',
    primaryCtaLabel: `Get Model Resetter (KSh ${RESETTER_PRICE_KSH})`,
    primaryCtaTarget: 'models',
    schemaType: 'WebPage',
    sections: [
      {
        heading: 'Main Pad Counter vs. Platen Pad Counter',
        paragraphs: [
          'Most Epson EcoTank and L-Series models track two separate internal waste ink counters: the Main Pad Counter (ink pumped during nozzle checks, power cleanings, and startup priming) and the Platen Pad Counter (overspray absorbed during borderless photo printing).',
          'When resetting via Particular Adjustment Mode -> Waste Ink Pad Counter, always click Check first to inspect both percentages. Many duplex and borderless models (such as L4160, L6190, L805, and L1800) require both checkboxes to be selected before clicking Initialize.',
        ],
      },
      {
        heading: 'Checklist Before Clicking Initialize',
        paragraphs: [
          'To avoid Communication Error 21000068 during initialization, make sure your printer is powered on without paper jams, connected directly via USB 2.0 (never Wi-Fi), and has an empty Windows print queue.',
        ],
        bullets: [
          'Cancel all stuck print documents in Devices and Printers -> See what is printing',
          'Select the exact USB port (e.g., USB001) instead of Auto in AdjProg',
          'Check current counter readings before initializing so you confirm the reset drops from 100% to 0%',
          'Turn the printer completely off for 10 seconds when AdjProg asks you to power cycle',
        ],
      },
    ],
    featuredModels: ['L3210', 'L3250', 'L4150', 'L4160', 'L6190', 'L8050', 'L1800', 'ET-2850'],
    faqs: [
      {
        question: 'Does resetting the waste ink pad counter affect firmware or ink levels?',
        answer:
          'No. Initializing the waste ink pad counter in AdjProg only resets the waste ink sponge counter back to 0% and leaves printer firmware and ink status intact.',
      },
      {
        question: 'Should I install an external waste ink bottle after resetting?',
        answer:
          'If you print high volumes (sublimation, DTF, cyber cafe document printing, or photo labs), routing the rear waste tube into an external bottle or replacing saturated pads prevents ink from pooling inside the printer.',
      },
    ],
    relatedLinks: [
      { label: 'How to Reset Epson Waste Ink Pad Counter', path: '/blog/how-to-reset-epson-waste-ink-pad-counter/' },
      { label: 'Understanding Waste Ink Counter Errors', path: '/blog/understanding-epson-waste-ink-counter-errors/' },
      { label: 'Epson Adjustment Program Overview', path: '/epson-adjustment-program/' },
    ],
  },
  {
    slug: 'epson-reset-software',
    path: '/epson-reset-software/',
    title: 'Epson Reset Software (Win 10 & 11) | Epson Service',
    description:
      'Verified Epson printer reset software and ink absorber utilities for Windows 7, 10, and 11. Covers EcoTank, Monochrome M-Series, Photo, and WorkForce models.',
    h1: 'Epson Printer Reset Software for Windows 7, Windows 10 & Windows 11',
    kicker: 'Windows Maintenance Tool · Unlimited Offline Resets · PDF Guide Included',
    lead:
      'Finding clean, working Epson reset software for Windows 10 and Windows 11 shouldn’t require risking malware from shady link farms. Epson Service provides tested, model-specific utilities paired with clear PDF setup instructions.',
    primaryCtaLabel: 'Find Software for Your Model',
    primaryCtaTarget: 'models',
    schemaType: 'SoftwareApplication',
    sections: [
      {
        heading: 'Why Windows Defender Alerts Happen on Epson Reset Software',
        paragraphs: [
          'Service-level Epson Adjustment Programs use packed loaders to bypass dealer hardware dongles. Because of that binary packing, Windows Defender and third-party antivirus suites often flag AdjProg.exe as a heuristic false positive and delete the executable right after extraction.',
          'Before extracting your resetter ZIP file, temporarily pause Real-time protection in Windows Security (or exclude your reset folder), extract with WinRAR or 7-Zip, reset your printer, and turn antivirus protection straight back on.',
        ],
      },
      {
        heading: 'Supported Windows Environments & Hardware Setup',
        paragraphs: [
          'Our Windows reset utilities support Windows 7, Windows 8, Windows 10, and Windows 11 (32-bit and 64-bit). Direct USB cable connection is mandatory—Mac macOS, Chromebooks, and phones cannot run native Windows AdjProg tools.',
        ],
        bullets: [
          'Direct USB 2.0 connection with official Epson printer driver installed',
          'Right-click -> Run as Administrator recommended on Windows 10 and 11',
          'Includes downloadable step-by-step PDF instructions in your customer account',
        ],
      },
    ],
    featuredModels: ['L3210', 'L3250', 'L3110', 'L3150', 'L1210', 'L1250', 'M1100', 'WF-2850'],
    faqs: [
      {
        question: 'Can I reuse the Epson reset software if the counter fills up again next year?',
        answer:
          'Yes. Every standalone AdjProg package from Epson Service runs offline on your Windows PC for unlimited resets on matching printer models.',
      },
      {
        question: 'What if I only have a Mac or need urgent help?',
        answer:
          'Connect your printer via USB to any nearby Windows laptop or desktop and book our AnyDesk Remote Reset so an Epson Service technician handles the reset for you.',
      },
    ],
    relatedLinks: [
      { label: 'Instant Epson Resetter Downloads', path: '/epson-resetter-download/' },
      { label: 'Epson Troubleshooting Hub', path: '/epson-printer-troubleshooting/' },
      { label: 'How to Use Epson Adjustment Program', path: '/blog/how-to-use-epson-adjustment-program/' },
    ],
  },
  {
    slug: 'epson-reset-service-kenya',
    path: '/epson-reset-service-kenya/',
    title: 'Epson Printer Reset Service Kenya & Nairobi | Epson Service',
    description:
      'Fast Epson printer reset service in Nairobi and across Kenya. Pay KSh 300 for AdjProg download or KSh 500 for live AnyDesk remote reset via M-Pesa / Paystack.',
    h1: 'Epson Printer Reset Service in Kenya & Nairobi (Online & AnyDesk Remote)',
    kicker: 'Epson Service Kenya · M-Pesa & Paystack · Instant Remote Support',
    lead:
      'Locked out by red blinking lights in Nairobi, Mombasa, Kisumu, Nakuru, Eldoret, or anywhere across Kenya? Epson Service gets your Epson printer back online in minutes—without hauling your printer to a repair shop.',
    primaryCtaLabel: `Book Remote Reset (KSh ${ANYDESK_RESET_PRICE_KSH})`,
    primaryCtaTarget: 'remote',
    schemaType: 'Service',
    sections: [
      {
        heading: 'Two Fast Ways Epson Service Unlocks Printers Across Kenya',
        paragraphs: [
          `Option 1 — Instant Software Download (KSh ${RESETTER_PRICE_KSH}): Checkout online via M-Pesa/Paystack and download the verified Epson Adjustment Program plus step-by-step PDF guide directly from your account.`,
          `Option 2 — Live AnyDesk Remote Reset (KSh ${ANYDESK_RESET_PRICE_KSH}): Simply connect your printer to a Windows PC via USB, open AnyDesk, share your 9-digit AnyDesk address, and let an Epson Service technician clear the waste ink counter live in under 5 minutes.`,
        ],
        bullets: [
          'Instant M-Pesa Mobile Money & card payments powered by Paystack (KES)',
          'Permanent access to purchased files and receipts inside your Epson Service account',
          'Direct WhatsApp support (+254 707 637 143) for Nairobi & nationwide customers',
        ],
      },
      {
        heading: 'Ideal for Cyber Cafes, Offices, Schools & Photo Studios',
        paragraphs: [
          'From busy Nairobi cyber cafes running Epson L3110 and L3210 fleets to photo studios running Epson L805, L8050, and L1800 DTF/ID printers across Kenya, remote waste ink resets prevent costly print downtime.',
        ],
      },
    ],
    featuredModels: ['L3210', 'L3110', 'L3250', 'L805', 'L8050', 'L1800', 'M200', 'M2140'],
    faqs: [
      {
        question: 'Do I have to bring my printer physically to Nairobi for a reset?',
        answer:
          'No. Because waste ink pad resets are performed via USB through your Windows computer, Epson Service resets printers remotely anywhere in Kenya (and globally) over AnyDesk.',
      },
      {
        question: 'How do I pay from Kenya?',
        answer:
          'You can pay directly on our website via Paystack (supports M-Pesa mobile money and debit/credit cards) or message us on WhatsApp for guided checkout.',
      },
    ],
    relatedLinks: [
      { label: 'Download Epson Resetter Tools', path: '/epson-resetter-download/' },
      { label: 'Epson Service Required Fix', path: '/epson-service-required/' },
      { label: 'All Supported Printer Models', path: '/epson-model-resetters/' },
    ],
  },
  {
    slug: 'epson-resetter-download',
    path: '/epson-resetter-download/',
    title: 'Epson Resetter Download – Verified AdjProg | Epson Service',
    description: `Instant download for 100% working Epson resetters across 185+ verified EcoTank, Photo, Monochrome & WorkForce models at KSh ${RESETTER_PRICE_KSH} with PDF guide.`,
    h1: 'Epson Resetter Download – Verified Model Packages & PDF Setup Guides',
    kicker: 'Instant Digital Delivery · Unlimited Offline Resets · Account Access',
    lead:
      'Find your exact Epson model, pay once, and unlock instant access to your verified Adjustment Program download and PDF reset instructions—stored permanently in your Epson Service account.',
    primaryCtaLabel: 'Open Full Resetter Catalog',
    primaryCtaTarget: 'catalog',
    schemaType: 'SoftwareApplication',
    sections: [
      {
        heading: 'How Digital Resetter Delivery Works at Epson Service',
        paragraphs: [
          'Every package in our catalog is mapped strictly to verified Epson model families. Select your exact printer model to confirm compatibility, complete Paystack checkout (M-Pesa or Card), and immediately download your resetter archive and PDF instructions.',
          'Signed-in customers can return to Epson Service from any device at any time and open "My Products" to re-download purchased files and setup guides.',
        ],
        bullets: [
          `Flat transparent pricing: KSh ${RESETTER_PRICE_KSH} per AdjProg package`,
          'Direct download link + PDF step-by-step instructions unlocked right after verification',
          'Supports re-downloading from your verified Auth0 account across devices',
        ],
      },
    ],
    featuredModels: ['L3210', 'L3250', 'L3110', 'L3150', 'L380', 'L4160', 'L805', 'L1800'],
    faqs: [
      {
        question: 'Can I re-download my resetter later if I switch computers?',
        answer:
          'Yes. As long as you sign in with the verified Auth0 account matching your order email, your purchased resetter products remain available under My Products.',
      },
      {
        question: 'What if my model is not listed on this page?',
        answer:
          'Check our full model directory or message Epson Service on WhatsApp with your exact printer model code before purchasing so we confirm the correct build.',
      },
    ],
    relatedLinks: [
      { label: 'Browse Complete Model Index', path: '/epson-model-resetters/' },
      { label: 'Epson Reset Software Requirements', path: '/epson-reset-software/' },
      { label: 'How to Reset Epson L3250', path: '/blog/how-to-reset-epson-l3250/' },
    ],
  },
  {
    slug: 'epson-printer-troubleshooting',
    path: '/epson-printer-troubleshooting/',
    title: 'Epson Troubleshooting & Red Lights | Epson Service',
    description:
      'Diagnose alternating red ink & paper lights, Error 21000068, Windows Defender blocks & fatal error LEDs on Epson EcoTank printers.',
    h1: 'Epson Printer Troubleshooting Hub – Diagnose Lights & Error Codes',
    kicker: 'LED Blink Patterns · Spooler Fixes · Communication Error 21000068',
    lead:
      'Not every blinking red light means you need a resetter. Use this diagnostic reference from Epson Service to distinguish waste ink counter lockouts from print spooler errors, USB issues, or mechanical obstructions.',
    primaryCtaLabel: 'Run Interactive Error Check or Book Help',
    primaryCtaTarget: 'remote',
    schemaType: 'WebPage',
    sections: [
      {
        heading: 'Decoding Epson Blinking Light Patterns',
        paragraphs: [
          '1. Ink & Paper Red LEDs Blinking Alternately (Power Solid): Classic waste ink pad counter overflow ("Ink pad is at the end of its service life"). Fixed by resetting the counter to 0% with AdjProg.',
          '2. All Lights Flashing Simultaneously at High Speed: Indicates a mechanical fatal error—paper jam, foreign object in carriage path, loose timing/encoder strip, or failed sensor. Inspect hardware before purchasing any software.',
        ],
      },
      {
        heading: 'Fixing Common AdjProg Errors (21000068 & 20000010)',
        paragraphs: [
          'Communication Error 21000068 happens when Windows cannot deliver service commands to the printer. Almost all cases come down to printing over Wi-Fi instead of USB, pending jobs stuck in the spooler, or leaving AdjProg port selection on Auto.',
        ],
        bullets: [
          'Plug USB directly into a rear PC port (disconnect USB extension hubs)',
          'Cancel every document in Windows Print Queue',
          'Pick the exact USBxxx port under AdjProg -> Select -> Port',
          'Run AdjProg.exe as Administrator',
        ],
      },
    ],
    featuredModels: ['L3210', 'L3110', 'L360', 'L380', 'L4150', 'L805', 'M200', 'XP-2100'],
    faqs: [
      {
        question: 'My printer shows Communication Error 21000068 — is the software broken?',
        answer:
          'No. Error 21000068 is a USB communication block caused by Wi-Fi connections, pending print jobs, missing Epson drivers, or selecting Auto instead of a specific USB port in AdjProg.',
      },
      {
        question: 'What if all lights blink together right after turning on?',
        answer:
          'Check inside the top cover for jammed scraps of paper, clean the transparent encoder strip behind the carriage gently, and verify the printhead moves freely when powered off.',
      },
    ],
    relatedLinks: [
      { label: 'Why Is My Epson Printer Blinking Red?', path: '/blog/why-is-my-epson-printer-blinking-red/' },
      { label: 'How to Fix Epson Printer Not Printing', path: '/blog/how-to-fix-epson-printer-not-printing/' },
      { label: 'Epson Service Required Guide', path: '/epson-service-required/' },
    ],
  },
  {
    slug: 'epson-model-resetters',
    path: '/epson-model-resetters/',
    title: 'All Supported Epson Model Resetters Directory | Epson Service',
    description:
      'Full directory of verified Epson printer models supported by Epson Service AdjProg resetters & AnyDesk remote service across L, M, ET, WF & XP series.',
    h1: 'Complete Directory of Supported Epson Printer Model Resetters',
    kicker: 'Verified Model Index · EcoTank · Monochrome · Photo & A3 · WorkForce',
    lead:
      'Click any verified Epson model below to open its dedicated resetter page, check supported waste ink counters and Windows requirements, and download the matching Adjustment Program or book AnyDesk remote reset.',
    primaryCtaLabel: `Open Catalog or Book Remote Reset`,
    primaryCtaTarget: 'catalog',
    schemaType: 'WebPage',
    sections: [
      {
        heading: 'Verified Compatibility Across Five Epson Printer Families',
        paragraphs: [
          'Every model linked below corresponds to an actively verified Adjustment Program build in the Epson Service catalog. We never list unverified models or make blanket claims.',
        ],
      },
    ],
    featuredModels: ['L3210', 'L3250', 'L3110', 'L3150', 'L4160', 'L5190', 'L805', 'L1800', 'M200', 'ET-2720'],
    faqs: [
      {
        question: 'How do I check which model number I have?',
        answer:
          'Look at the front top-right or bezel sticker of your Epson printer (for example L3210, L3150, L4160, or M200), or check the printer name in Windows Devices and Printers.',
      },
    ],
    relatedLinks: [
      { label: 'EcoTank L-Series Resetters', path: '/category/ecotank-l-series/' },
      { label: 'Photo & A3 Wide-Format Resetters', path: '/category/photo-wide-format/' },
      { label: 'Monochrome M-Series Resetters', path: '/category/monochrome-m-series/' },
      { label: 'ET, WF, Stylus & XP Resetters', path: '/category/et-wf-legacy/' },
    ],
  },
];

export const BLOG_ARTICLES: BlogArticleData[] = [
  {
    slug: 'how-to-fix-epson-service-required-error',
    path: '/blog/how-to-fix-epson-service-required-error/',
    title: 'How to Fix Epson Service Required Error',
    seoTitle: 'How to Fix Epson Service Required Error | Epson Service',
    description:
      'Step-by-step guide to fixing Epson "Service Required: ink pad at end of service life" using AdjProg or AnyDesk remote reset.',
    h1: 'How to Fix Epson Service Required Error (“Ink Pad at End of Service Life”)',
    category: 'Error Fixes',
    publishedDate: '2026-11-20',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '5 min read',
    excerpt:
      'Everything you need to confirm a waste ink pad lockout, clear Windows print queues, reset your Epson mainboard counter to 0%, and prevent ink leaks afterward.',
    featuredModels: ['L3210', 'L3110', 'L3250', 'L3150', 'L5190', 'L805'],
    sections: [
      {
        heading: '1. Confirm It Is a Waste Ink Pad Counter Error',
        paragraphs: [
          'Before downloading any tool, open Epson Status Monitor 3 on Windows and click your printer. If the exact message reads "A printer\'s ink pad is at the end of its service life. Please contact Epson Support" (or "Service Required"), resetting the waste ink counter will unlock the printer immediately.',
        ],
      },
      {
        heading: '2. Switch From Wi-Fi to a Direct USB Connection',
        paragraphs: [
          'Many users with Wi-Fi models (like L3150, L3250, L4160, and L5190) try to run AdjProg wirelessly. Adjustment Programs communicate over direct USB service endpoints only, so always plug a USB 2.0 cable directly into your Windows laptop or desktop.',
        ],
      },
      {
        heading: '3. Initialize the Counter Using Your Model-Matched AdjProg',
        paragraphs: [
          'Pause Windows Defender Real-time protection temporarily, extract your model-specific AdjProg ZIP archive, right-click AdjProg.exe -> Run as Administrator, select your exact model and active USB port, open Particular Adjustment Mode -> Waste Ink Pad Counter -> Check -> Initialize, then power cycle the printer off for 10 seconds.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does the Service Required fix work without taking the printer to a technician?',
        answer:
          'Yes. You can either run the KSh 300 Adjustment Program yourself on Windows or book a KSh 500 AnyDesk Remote Reset with Epson Service.',
      },
    ],
    relatedLinks: [
      { label: 'Epson Service Required Recovery Page', path: '/epson-service-required/' },
      { label: 'Epson Reset Service Kenya', path: '/epson-reset-service-kenya/' },
    ],
  },
  {
    slug: 'how-to-reset-epson-waste-ink-pad-counter',
    path: '/blog/how-to-reset-epson-waste-ink-pad-counter/',
    title: 'How to Reset Epson Waste Ink Pad Counter',
    seoTitle: 'How to Reset Epson Waste Ink Pad Counter | Epson Service',
    description:
      'Complete guide to checking and initializing the Main Pad Counter and Platen Pad Counter on Epson EcoTank, Monochrome, and Photo printers over USB.',
    h1: 'How to Reset Epson Waste Ink Pad Counter Safely',
    category: 'Maintenance Guides',
    publishedDate: '2026-11-21',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '4 min read',
    excerpt:
      'Learn the difference between Main Pad and Platen Pad counters, how to read percentages before initializing, and how to care for physical ink sponges.',
    featuredModels: ['L3210', 'L4160', 'L6190', 'L805', 'L1800', 'M2140'],
    sections: [
      {
        heading: 'Reading Counter Percentages Before Resetting',
        paragraphs: [
          'Always click Check inside Waste Ink Pad Counter first. You will see the current point count and percentage (for example 100.00%). Tick every counter shown near or at 100%—typically Main pad counter and, on duplex or photo units, Platen / Borderless pad counter.',
        ],
      },
      {
        heading: 'Initializing and Power Cycling Properly',
        paragraphs: [
          'Click Initialize and accept the prompt. When AdjProg instructs "Please turn off the printer," press the printer power button to switch it completely off, wait 10 seconds, then turn it back on. Re-checking the counter afterward should show 0%.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Why does the counter still show 100% if I did not turn the printer off?',
        answer:
          'Epson printers commit the new 0% EEPROM value during the power-down cycle. Always power off for 10 full seconds before turning the machine back on.',
      },
    ],
    relatedLinks: [
      { label: 'Waste Ink Pad Reset Guide', path: '/epson-waste-ink-pad-reset/' },
      { label: 'Understanding Waste Ink Counter Errors', path: '/blog/understanding-epson-waste-ink-counter-errors/' },
    ],
  },
  {
    slug: 'why-is-my-epson-printer-blinking-red',
    path: '/blog/why-is-my-epson-printer-blinking-red/',
    title: 'Why Is My Epson Printer Blinking Red?',
    seoTitle: 'Why Is My Epson Printer Blinking Red? | Epson Service',
    description:
      'Decode Epson red blinking lights: alternating ink & paper LEDs vs rapid flashing. Learn when AdjProg resets fix it and when hardware needs checking.',
    h1: 'Why Is My Epson Printer Blinking Red? Every Light Pattern Decoded',
    category: 'Diagnostics',
    publishedDate: '2026-11-22',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '5 min read',
    excerpt:
      'Identify whether your alternating or simultaneous flashing red LEDs mean a full waste ink pad counter, paper feed error, or carriage encoder obstruction.',
    featuredModels: ['L3110', 'L3210', 'L3150', 'L3250', 'L380', 'L360'],
    sections: [
      {
        heading: 'Alternating Ink & Paper Red Lights (Counter Overflow)',
        paragraphs: [
          'If the Ink Drop LED and Paper LED blink one after the other (ping-pong style) while the power light stays solid, the printer’s waste ink pad counter has hit 100%. This is especially common on Epson L3110, L3210, L3150, L3250, L380, and L1110.',
        ],
      },
      {
        heading: 'All Red & Power Lights Blinking Together (Hardware / Fatal Error)',
        paragraphs: [
          'If every LED blinks rapidly at the same time, do NOT assume it is the waste ink pad counter. Check for torn paper scraps around the rear rollers, wipe any ink smudges off the clear plastic encoder strip behind the printhead, and ensure the scanner unit or ink cover closes cleanly.',
        ],
      },
    ],
    faqs: [
      {
        question: 'My Ink red light is solid (not blinking) — what does that mean?',
        answer:
          'A solid Ink light usually indicates an initial ink charge request or a cartridge/maintenance box prompt rather than a waste ink overflow.',
      },
    ],
    relatedLinks: [
      { label: 'Epson Printer Troubleshooting Hub', path: '/epson-printer-troubleshooting/' },
      { label: 'Epson Service Required Error Guide', path: '/epson-service-required/' },
    ],
  },
  {
    slug: 'how-to-use-epson-adjustment-program',
    path: '/blog/how-to-use-epson-adjustment-program/',
    title: 'How to Use Epson Adjustment Program',
    seoTitle: 'How to Use Epson Adjustment Program (AdjProg) | Epson Service',
    description:
      'Complete walkthrough for extracting, whitelisting in Windows Security, selecting USB ports, and running Epson Adjustment Program (AdjProg.exe) safely.',
    h1: 'How to Use Epson Adjustment Program (AdjProg) Step by Step',
    category: 'Tutorials',
    publishedDate: '2026-11-23',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '6 min read',
    excerpt:
      'Avoid Communication Error 21000068 and antivirus quarantines with this clean Windows 7, 10, and 11 walkthrough for running Epson AdjProg.',
    featuredModels: ['L3210', 'L3110', 'L805', 'L1800', 'L4150', 'M200'],
    sections: [
      {
        heading: 'Step 1: Prepare Windows & Whitelist the Folder',
        paragraphs: [
          'Create a dedicated folder such as C:\\EpsonReset on your Windows PC and add it to Windows Security -> Virus & threat protection -> Exclusions (or pause Real-time protection for 5 minutes). Extract all files from the AdjProg ZIP archive into that folder—never launch AdjProg directly from inside a compressed ZIP preview.',
        ],
      },
      {
        heading: 'Step 2: Select Printer Model & Exact USB Port',
        paragraphs: [
          'Right-click AdjProg.exe -> Run as Administrator. Click Select in the upper right, set your exact Model Name, and change Port from Auto selection to the active USB port matching your printer (for example USB001).',
        ],
      },
      {
        heading: 'Step 3: Reset & Verify at 0%',
        paragraphs: [
          'Click Particular Adjustment Mode -> Waste Ink Pad Counter -> OK -> tick Main pad counter -> Check -> Initialize -> power cycle printer.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Why did AdjProg.exe disappear when I extracted it?',
        answer:
          'Windows Defender quarantined the loader automatically. Add a folder exclusion first, then extract the ZIP archive again.',
      },
    ],
    relatedLinks: [
      { label: 'Epson Adjustment Program Overview', path: '/epson-adjustment-program/' },
      { label: 'Epson Reset Software for Windows', path: '/epson-reset-software/' },
    ],
  },
  {
    slug: 'how-to-reset-epson-l3110',
    path: '/blog/how-to-reset-epson-l3110/',
    title: 'How to Reset Epson L3110',
    seoTitle: 'How to Reset Epson L3110 Blinking Red Lights | Epson Service',
    description:
      'Fix Epson L3110 alternating red lights and Service Required error in 3 minutes. Download the verified L3110 AdjProg (KSh 300) or book AnyDesk remote reset.',
    h1: 'How to Reset Epson L3110 (Fix Alternating Red Lights & Service Required)',
    category: 'Model Guides',
    publishedDate: '2026-11-24',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '4 min read',
    excerpt:
      'Specific reset instructions for the Epson EcoTank L3110 multifunction printer using the Gen-2 AdjProg utility or remote AnyDesk service.',
    featuredModels: ['L3110', 'L3150', 'L1110', 'L3100', 'L5190'],
    sections: [
      {
        heading: 'Recognizing Waste Ink Lockout on the Epson L3110',
        paragraphs: [
          'Because the Epson L3110 does not have an LCD screen, a full waste ink counter shows up as alternating blinking red Ink and Paper lights while Windows Status Monitor displays "A printer\'s ink pad is at the end of its service life."',
        ],
      },
      {
        heading: 'Resetting Epson L3110 With AdjProg',
        paragraphs: [
          'Connect the L3110 via USB, clear pending print jobs, run the L3110 Adjustment Program as Administrator, choose Model L3110 and your USB port, check both Main pad counter and Platen pad counter, click Initialize, and power cycle the printer off and back on.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does the L3110 resetter also work for L3150 and L1110?',
        answer:
          'Yes, our verified EcoTank Gen-2 AdjProg package supports L1110, L3100, L3101, L3110, L3116, L3150, L3151, L3156, and L5190.',
      },
    ],
    relatedLinks: [
      { label: 'Epson L3110 Dedicated Resetter Page', path: '/epson-l3110-resetter/' },
      { label: 'Epson L3150 Dedicated Resetter Page', path: '/epson-l3150-resetter/' },
    ],
  },
  {
    slug: 'how-to-reset-epson-l3150',
    path: '/blog/how-to-reset-epson-l3150/',
    title: 'How to Reset Epson L3150',
    seoTitle: 'How to Reset Epson L3150 Waste Ink Counter | Epson Service',
    description:
      'Reset Epson L3150 Service Required error over USB (not Wi-Fi). Download verified Epson L3150 AdjProg or request AnyDesk remote reset in Kenya.',
    h1: 'How to Reset Epson L3150 Waste Ink Pad Counter (USB Setup Guide)',
    category: 'Model Guides',
    publishedDate: '2026-11-25',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '4 min read',
    excerpt:
      'Why your Epson L3150 must be connected via USB instead of Wi-Fi during the reset, plus step-by-step AdjProg instructions.',
    featuredModels: ['L3150', 'L3110', 'L3151', 'L3156', 'L5190'],
    sections: [
      {
        heading: 'Important USB Requirement for Wi-Fi Epson L3150 Users',
        paragraphs: [
          'Most Epson L3150 printers are set up on office Wi-Fi, so many users never plug in a USB cable until the red lights appear. However, Epson Adjustment Program cannot reset counters over Wi-Fi. Plug a standard USB-B printer cable directly from the L3150 to your Windows PC before opening AdjProg.',
        ],
      },
      {
        heading: 'Clearing the L3150 Counter & Returning to Wi-Fi',
        paragraphs: [
          'Once you select L3150 and the USB port inside AdjProg, check and initialize the Main pad counter and Platen pad counter, power cycle the printer, and then you can unplug the USB cable and resume normal Wi-Fi printing.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Will resetting the L3150 erase my saved Wi-Fi password?',
        answer:
          'No. Resetting the Waste Ink Pad Counter only initializes the waste ink EEPROM counter and leaves your Wi-Fi configuration untouched.',
      },
    ],
    relatedLinks: [
      { label: 'Epson L3150 Dedicated Resetter Page', path: '/epson-l3150-resetter/' },
      { label: 'Epson Reset Service Kenya', path: '/epson-reset-service-kenya/' },
    ],
  },
  {
    slug: 'how-to-reset-epson-l3250',
    path: '/blog/how-to-reset-epson-l3250/',
    title: 'How to Reset Epson L3250',
    seoTitle: 'How to Reset Epson L3250 Red Blinking Lights | Epson Service',
    description:
      'Complete guide to resetting the Epson EcoTank L3250 (and L3210 / L3251 / L3256) waste ink counter back to 0% using the Gen-3 AdjProg tool or AnyDesk.',
    h1: 'How to Reset Epson L3250 Waste Ink Counter & Clear Red Lights',
    category: 'Model Guides',
    publishedDate: '2026-11-26',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '4 min read',
    excerpt:
      'Do not run older L3150 tools on the Gen-3 Epson L3250. Follow this verified USB setup and AdjProg reset guide for L3250 printers.',
    featuredModels: ['L3250', 'L3210', 'L3251', 'L3256', 'L3260', 'L5290'],
    sections: [
      {
        heading: 'Use Gen-3 AdjProg (Not L3110/L3150 Software)',
        paragraphs: [
          'Although the Epson L3250 looks similar to the older L3150, it uses updated mainboard electronics. Always use the verified Gen-3 Adjustment Program covering L3210, L3250, L3251, L3256, L3260, and L5290.',
        ],
      },
      {
        heading: 'Quick L3250 Reset Steps',
        paragraphs: [
          'Connect the L3250 directly to a Windows PC via USB, pause Windows Defender briefly, extract and launch AdjProg.exe as Administrator, select Model L3250 and the USBxxx port, initialize Main pad counter under Waste Ink Pad Counter, and power cycle off for 10 seconds.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can I clear the Epson L3250 counter from Epson Smart Panel on my phone?',
        answer:
          'No. Epson Smart Panel can display ink and error alerts, but resetting the internal waste ink counter requires running the Windows AdjProg tool over USB.',
      },
    ],
    relatedLinks: [
      { label: 'Epson L3250 Dedicated Resetter Page', path: '/epson-l3250-resetter/' },
      { label: 'Epson L3210 Dedicated Resetter Page', path: '/epson-l3210-resetter/' },
    ],
  },
  {
    slug: 'how-to-reset-epson-l4160',
    path: '/blog/how-to-reset-epson-l4160/',
    title: 'How to Reset Epson L4160',
    seoTitle: 'How to Reset Epson L4160 Waste Ink Counter | Epson Service',
    description:
      'Clear "Ink pad needs service" on auto-duplex Epson L4160, L4150, L4260, L6160 & L6190. Verified Windows 10/11 AdjProg & AnyDesk remote help.',
    h1: 'How to Reset Epson L4160 Waste Ink Pad & Borderless Platen Counters',
    category: 'Model Guides',
    publishedDate: '2026-11-27',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '4 min read',
    excerpt:
      'Auto-duplex EcoTank L4160 printers track both Main and Platen/Borderless counters. Learn how to check and reset both safely.',
    featuredModels: ['L4160', 'L4150', 'L4260', 'L6160', 'L6190'],
    sections: [
      {
        heading: 'Checking Both Counters on Duplex L4160 Units',
        paragraphs: [
          'On the Epson L4160, borderless photo printing and automatic double-sided printing add ink to the Platen Pad Counter as well as the Main Pad Counter. Inside Particular Adjustment Mode -> Waste Ink Pad Counter, tick every counter checkbox shown, click Check, then click Initialize.',
        ],
      },
      {
        heading: 'Does L4160 Also Have a Replaceable Maintenance Box?',
        paragraphs: [
          'Note that while later L6xxx models (such as L6160/L6190) use a chipped C13T04D100 maintenance box chip for the main tank, platen pad counters and internal service messages on L4150/L4160 require USB Adjustment Program initialization.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does the L4160 AdjProg work on Windows 11?',
        answer:
          'Yes, our Duplex EcoTank L4150/L4160/L4260 package is tested on Windows 10 and Windows 11 when connected over USB 2.0.',
      },
    ],
    relatedLinks: [
      { label: 'Epson L4160 Dedicated Resetter Page', path: '/epson-l4160-resetter/' },
      { label: 'Epson L4150 Dedicated Resetter Page', path: '/epson-l4150-resetter/' },
    ],
  },
  {
    slug: 'how-to-fix-epson-printer-not-printing',
    path: '/blog/how-to-fix-epson-printer-not-printing/',
    title: 'How to Fix Epson Printer Not Printing',
    seoTitle: 'How to Fix Epson Printer Not Printing | Epson Service',
    description:
      'Diagnose why your Epson EcoTank printer is not printing: stuck Windows spooler, offline Wi-Fi port, blank pages, or Service Required ink pad counter lock.',
    h1: 'How to Fix an Epson Printer Not Printing (Software, Spooler & Hardware Checks)',
    category: 'Diagnostics',
    publishedDate: '2026-11-28',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '5 min read',
    excerpt:
      'Work through a practical troubleshooting checklist to see if your Epson is blocked by a Windows print queue error, clogged nozzles, or a 100% waste ink lockout.',
    featuredModels: ['L3210', 'L3110', 'L3250', 'M200', 'WF-2850', 'L805'],
    sections: [
      {
        heading: 'Check Status Monitor Before Reinstalling Drivers',
        paragraphs: [
          'If your Epson refuses to pull paper and flashes alternating red lights, Status Monitor will report "Service Required" or "Ink pad at end of service life"—a software counter lock that driver reinstallation cannot bypass.',
        ],
      },
      {
        heading: 'Fixing Stuck Print Queues & Blank Pages',
        paragraphs: [
          'If no red lights are blinking, open Services (services.msc), restart Print Spooler, switch to a direct USB port if Wi-Fi drops, and run one Nozzle Check + Head Cleaning from Epson Printing Preferences if ink tanks are filled.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Why does my printer show Offline even though it is powered on?',
        answer:
          'Wi-Fi IP address changes frequently cause Windows to mark Epson printers offline. Connect via USB or re-verify the printer port IP in Printer Properties.',
      },
    ],
    relatedLinks: [
      { label: 'Epson Printer Troubleshooting Hub', path: '/epson-printer-troubleshooting/' },
      { label: 'Epson Service Required Fix', path: '/epson-service-required/' },
    ],
  },
  {
    slug: 'understanding-epson-waste-ink-counter-errors',
    path: '/blog/understanding-epson-waste-ink-counter-errors/',
    title: 'Understanding Epson Waste Ink Counter Errors',
    seoTitle: 'Understanding Epson Waste Ink Counter Errors | Epson Service',
    description:
      'Technical explanation of how Epson calculates waste ink pad overflow, why EcoTank printers trigger Service Required, and best practices after resetting.',
    h1: 'Understanding Epson Waste Ink Counter Errors & Physical Pad Lifespan',
    category: 'Technical Deep Dive',
    publishedDate: '2026-11-29',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '5 min read',
    excerpt:
      'How Epson firmware counts priming flushes, why counters fill faster after frequent head cleanings, and how to maintain your printer long-term.',
    featuredModels: ['L3210', 'L3110', 'L805', 'L1800', 'L14150', 'M200'],
    sections: [
      {
        heading: 'Why Frequent Head Cleanings Trigger Service Required Early',
        paragraphs: [
          'Printing normal pages consumes very little waste ink counter capacity. By contrast, repeated Head Cleaning and Power Cleaning cycles pump heavy ink volume straight into the waste pad to purge air from printhead nozzles—causing heavy users to reach 100% much faster.',
        ],
      },
      {
        heading: 'Software Reset + Physical Sponge Maintenance',
        paragraphs: [
          'An Adjustment Program reset restores the EEPROM counter to 0%, giving you immediate use of your printer again. To keep your desk and internal electronics clean over multiple reset cycles, inspect or replace the absorbent pads inside the rear waste tray.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How many times can I reset a waste ink pad counter?',
        answer:
          'Electronically, the counter can be initialized multiple times with AdjProg. Physically, you should clean or replace the sponge pads or attach an external waste bottle after 1–2 software resets.',
      },
    ],
    relatedLinks: [
      { label: 'Epson Waste Ink Pad Reset Guide', path: '/epson-waste-ink-pad-reset/' },
      { label: 'All Supported Epson Model Resetters', path: '/epson-model-resetters/' },
    ],
  },
  {
    slug: 'epson-l3210-red-light-blinking-reset-guide',
    path: '/blog/epson-l3210-red-light-blinking-reset-guide/',
    title: 'How to Reset Epson L3210',
    seoTitle: 'How to Reset Epson L3210 Red Light Blinking | Epson Service',
    description:
      'Fix Epson L3210 alternating Ink and Paper red lights and Service Required errors in minutes with the verified L3210 AdjProg (KSh 300) or AnyDesk reset.',
    h1: 'How to Reset Epson L3210 (Fix Ink & Paper Red Lights Blinking)',
    category: 'Model Guides',
    publishedDate: '2026-12-13',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '4 min read',
    excerpt:
      'Dedicated walkthrough for resetting the Epson EcoTank L3210 waste ink pad counter back to 0% when both red LEDs blink alternately.',
    featuredModels: ['L3210', 'L3250', 'L3251', 'L1210', 'L3260', 'L5290'],
    sections: [
      {
        heading: 'Why Epson L3210 Red Lights Blink Alternately',
        paragraphs: [
          'When your Epson L3210 power light stays solid while the red Ink and Paper indicators flash alternately, Windows Status Monitor 3 reports "A printer\'s ink pad is at the end of its service life." That lockout means the internal EEPROM Main Pad Counter has reached 100%.',
        ],
      },
      {
        heading: 'Using the Gen-3 Epson L3210 AdjProg Utility',
        paragraphs: [
          'Connect your Epson L3210 directly to a Windows 7, 10, or 11 computer via USB 2.0, cancel paused spooler jobs, run the verified Gen-3 AdjProg as Administrator, choose Model L3210 and your active USB port, open Particular Adjustment Mode -> Waste Ink Pad Counter -> Check -> Initialize, then power cycle the printer off for 10 seconds.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can I use an older L3110 resetter on my Epson L3210?',
        answer:
          'No. The Epson L3210 uses a Gen-3 mainboard and requires the L3210 / L3250 / L1210 Adjustment Program build rather than the older L3110 tool.',
      },
    ],
    relatedLinks: [
      { label: 'Epson L3210 Dedicated Resetter Page', path: '/epson-l3210-resetter/' },
      { label: 'Epson L3250 Dedicated Resetter Page', path: '/epson-l3250-resetter/' },
    ],
  },
  {
    slug: 'epson-error-e-11-ink-pad-end-of-service-life',
    path: '/blog/epson-error-e-11-ink-pad-end-of-service-life/',
    title: 'Fix Epson Error E-11 Ink Pad Full',
    seoTitle: 'Fix Epson Error E-11 Ink Pad Full | Epson Service',
    description:
      'Clear Epson Error Code E-11 ("A printer\'s ink pad is at the end of its service life") on L4160, L5190, L5290 & EcoTank LCD models fast.',
    h1: 'Epson Error E-11 (“Ink Pad at End of Service Life”): Full Fix Guide',
    category: 'Error Fixes',
    publishedDate: '2026-12-13',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '4 min read',
    excerpt:
      'What Epson LCD error code E-11 means, which models show E-11 instead of blinking LEDs alone, and how to reset Main & Platen counters cleanly.',
    featuredModels: ['L4160', 'L5190', 'L5290', 'L4260', 'L6190', 'L850'],
    sections: [
      {
        heading: 'What Epson Error Code E-11 Means',
        paragraphs: [
          'Epson EcoTank printers equipped with front LCD screens display Error E-11 when the internal waste ink absorber counter reaches 100% capacity. On screenless models like L3110 and L3210, the exact same EEPROM condition triggers alternating red blinking lights.',
        ],
      },
      {
        heading: 'Clearing E-11 Over Direct USB',
        paragraphs: [
          'Connect a USB cable directly to a Windows PC, launch your model-matched Epson Adjustment Program as Administrator, tick both Main pad counter and Platen pad counter under Waste Ink Pad Counter, click Check, click Initialize, and turn the printer off for 10 seconds to clear Error E-11.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does Epson Error E-11 mean the printhead is broken?',
        answer:
          'No. Error E-11 is purely a waste ink pad maintenance counter limit and clears immediately once the counter is initialized back to 0%.',
      },
    ],
    relatedLinks: [
      { label: 'Epson Service Required Error Guide', path: '/epson-service-required/' },
      { label: 'Epson Waste Ink Pad Counter Reset', path: '/epson-waste-ink-pad-reset/' },
    ],
  },
  {
    slug: 'fix-epson-adjprog-communication-error-21000068',
    path: '/blog/fix-epson-adjprog-communication-error-21000068/',
    title: 'Fix AdjProg Error 21000068 & 20000010',
    seoTitle: 'Fix Epson AdjProg Communication Error 21000068 | Epson Service',
    description:
      'Solve Epson Adjustment Program Communication Error 21000068, 20000010 & 21000069 in 2 minutes: USB port selection, print spooler cleanup & driver checks.',
    h1: 'How to Fix Epson AdjProg Communication Error 21000068 & 20000010',
    category: 'Diagnostics',
    publishedDate: '2026-12-13',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '4 min read',
    excerpt:
      'Step-by-step checklist when AdjProg fails to read or initialize your Epson waste ink counter because of USB ports, stuck print jobs, or Wi-Fi selection.',
    featuredModels: ['L3210', 'L3250', 'L3110', 'L3150', 'L805', 'M200'],
    sections: [
      {
        heading: 'Why Communication Error 21000068 Happens',
        paragraphs: [
          'Error 21000068 (and related codes 20000010 or 21000069) means AdjProg.exe cannot open an exclusive bidirectional USB pipe to the printer mainboard. The top causes are stuck documents waiting in the Windows print queue, leaving Port set to Auto Selection instead of USB001/USB002, or trying to reset over Wi-Fi.',
        ],
      },
      {
        heading: '5-Step Fix That Resolves Almost Every Port Error',
        paragraphs: [
          'First, open Devices and Printers -> See what is printing -> Cancel All Documents. Next, plug the USB cable directly into a rear PC port (avoid unpowered USB hubs), confirm Epson official drivers are installed, pick the exact USBxxx port under AdjProg Select, and close Epson Status Monitor notifications temporarily if needed.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can Epson Service troubleshoot Error 21000068 live on my PC?',
        answer:
          'Yes. If Communication Error 21000068 persists after clearing the queue, book our KSh 500 AnyDesk Remote Reset and a technician will inspect ports and complete the reset live.',
      },
    ],
    relatedLinks: [
      { label: 'How to Use Epson Adjustment Program', path: '/blog/how-to-use-epson-adjustment-program/' },
      { label: 'Remote Epson Reset Service Kenya', path: '/epson-reset-service-kenya/' },
    ],
  },
  {
    slug: 'epson-l805-l1800-dtf-sublimation-waste-ink-reset',
    path: '/blog/epson-l805-l1800-dtf-sublimation-waste-ink-reset/',
    title: 'Reset Epson L805, L1800 & L8050',
    seoTitle: 'Reset Epson L805, L1800 & L8050 DTF | Epson Service',
    description:
      'Reset Epson L805, L1800, L8050 & L18050 photo, PVC card, sublimation, and DTF waste ink pad counters back to 0% without interrupting print jobs.',
    h1: 'How to Reset Epson L805, L1800 & L8050 for Photo, PVC & DTF Printers',
    category: 'Model Guides',
    publishedDate: '2026-12-13',
    updatedDate: LAST_MODIFIED_DATE,
    readTime: '5 min read',
    excerpt:
      'High-volume DTF, sublimation, and 6-color photo studios hit waste ink limits fast. Here is how to reset L805, L1800, L8050 & L18050 safely.',
    featuredModels: ['L805', 'L1800', 'L8050', 'L18050', 'L850', 'L1300'],
    sections: [
      {
        heading: 'Why DTF & Photo Epson Printers Fill Waste Counters Faster',
        paragraphs: [
          'Custom 6-color printers like the Epson L805, L1800, L8050, and L18050 used for DTF white ink circulation, PVC card printing, and borderless photos perform frequent head cleanings. Every cleaning cycle increments the Main and Platen waste counters quickly.',
        ],
      },
      {
        heading: 'Resetting Counters & Routing an External Waste Bottle',
        paragraphs: [
          'Use the matching Photo or Wide-Format Adjustment Program over USB to reset both Main Pad Counter and Platen Pad Counter to 0%. Because DTF and sublimation inks are thick, Epson Service strongly recommends routing the rear waste tube into an external waste ink tank bottle.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does Epson Service offers separate resetters for L8050 and L18050?',
        answer:
          'Yes. Newer L8050 and L18050 EcoTank Photo models use updated mainboards and have dedicated verified pages and packages on Epson Service.',
      },
    ],
    relatedLinks: [
      { label: 'Epson L805 Dedicated Resetter Page', path: '/epson-l805-resetter/' },
      { label: 'Epson L1800 Dedicated Resetter Page', path: '/epson-l1800-resetter/' },
      { label: 'Photo & A3 Wide-Format Resetters', path: '/category/photo-wide-format/' },
    ],
  },
];

export interface ModelPageData {
  entry: VerifiedModelEntry;
  title: string;
  description: string;
  canonicalUrl: string;
  h1: string;
  subtitle: string;
  hasLcdDisplay: boolean;
  symptomSummary: string;
  usageSteps: string[];
  troubleshootingTips: string[];
  relatedModels: VerifiedModelEntry[];
  relatedArticles: BlogArticleData[];
  faqs: { question: string; answer: string }[];
  categoryMeta: CategoryPageMeta;
}

export function buildModelPageData(
  entry: VerifiedModelEntry,
  catalog: ResetterPackage[] = RESETTER_CATALOG
): ModelPageData {
  const { model, path, pkg } = entry;
  const upper = model.toUpperCase();
  const hasLcdDisplay =
    /^(L41|L42|L45|L51|L52|L55|L56|L60|L61|L62|L64|L65|L81|L85|L14|L15|M21|M31|ET-275|ET-285|ET-3|ET-4|ET-8|ET-15|ET-16|WF-|XP-4|XP-5|SC-)/.test(
      upper
    );

  const symptomSummary = hasLcdDisplay
    ? `LCD screen shows "Service Required" or "A printer's ink pad is at the end of its service life", and printing is halted.`
    : `Alternating blinking red Ink Drop and Paper LEDs with solid Power light, paired with "A printer's ink pad is at the end of its service life" in Epson Status Monitor.`;

  const allUnique = getAllUniqueVerifiedModels(catalog);
  const samePkgOthers = allUnique.filter(
    (item) => item.pkg.id === pkg.id && item.slug !== entry.slug
  );
  const sameSeriesOthers = allUnique.filter(
    (item) => item.pkg.series === pkg.series && item.pkg.id !== pkg.id
  );
  const relatedModels = [...samePkgOthers, ...sameSeriesOthers].slice(0, 12);

  const directArticle = BLOG_ARTICLES.find((a) =>
    a.slug === `how-to-reset-epson-${entry.slug}`
  );
  const generalArticles = BLOG_ARTICLES.filter(
    (a) =>
      a.slug === 'how-to-fix-epson-service-required-error' ||
      a.slug === 'how-to-reset-epson-waste-ink-pad-counter' ||
      a.slug === 'how-to-use-epson-adjustment-program'
  );
  const relatedArticles = directArticle
    ? [directArticle, ...generalArticles].slice(0, 4)
    : generalArticles.slice(0, 3);

  const categoryMeta =
    CATEGORY_PAGES.find((c) => c.series === pkg.series) ?? CATEGORY_PAGES[0];

  const title = `Epson ${model} Resetter & AdjProg Download | Epson Service`;
  const description = `Fix Epson ${model} Service Required & blinking red lights. Download ${model} AdjProg resetter (KSh ${pkg.priceKsh}) or book AnyDesk remote reset (KSh ${pkg.remoteResetKsh}).`;
  const canonicalUrl = `${SITE_URL}${path}`;
  const h1 = `Epson ${model} Resetter & Adjustment Program (AdjProg)`;

  const usageSteps = [
    `Connect your Epson ${model} printer directly to a Windows PC (${pkg.osSupport}) using a USB 2.0 cable—never over Wi-Fi.`,
    `Cancel any stuck documents in the Windows print queue and pause Windows Defender Real-time protection briefly while extracting the archive.`,
    `Right-click AdjProg.exe inside the extracted folder and select Run as Administrator.`,
    `Click Select, confirm Model Name is Epson ${model}, and pick your active USB port (such as USB001) instead of Auto.`,
    `Open Particular Adjustment Mode -> Waste Ink Pad Counter, tick ${pkg.countersSupported.join(' & ')}, click Check, then click Initialize.`,
    `When prompted, power off the Epson ${model} completely for 10 seconds and power back on to clear the lockout.`,
  ];

  const troubleshootingTips = [
    `If AdjProg reports Communication Error 21000068 on your Epson ${model}, switch to a rear motherboard USB port, clear pending print jobs, and manually choose the USBxxx port.`,
    `If Windows Defender quarantines AdjProg.exe upon extraction, add a folder exclusion in Windows Security before unzipping with WinRAR.`,
    `If all LEDs flash simultaneously right after powering on instead of alternating ink/paper lights, inspect for a paper jam or dirty encoder strip before resetting.`,
  ];

  const faqs = [
    {
      question: `How do I reset the Epson ${model} "ink pad is at the end of its service life" error?`,
      answer: `Connect the Epson ${model} directly via USB to Windows, run the verified ${pkg.title} utility as Administrator, select Waste Ink Pad Counter -> Check -> Initialize, then turn the printer off for 10 seconds and back on.`,
    },
    {
      question: `How much does the Epson ${model} AdjProg resetter or remote reset cost at Epson Service?`,
      answer: `The standalone Epson ${model} Adjustment Program download (+ PDF instructions) is KSh ${pkg.priceKsh} for unlimited offline resets on your Windows PC. Live technician AnyDesk remote reset service is KSh ${pkg.remoteResetKsh}.`,
    },
    {
      question: `Can I reset my Epson ${model} remotely from Nairobi or anywhere in Kenya?`,
      answer: `Yes. Epson Service offers both instant M-Pesa/Paystack downloads and live AnyDesk remote resets for Epson ${model} printers anywhere in Kenya and globally.`,
    },
    {
      question: `Which counters does the Epson ${model} Adjustment Program reset?`,
      answer: `This verified package supports: ${pkg.countersSupported.join(', ')}.`,
    },
  ];

  return {
    entry,
    title,
    description,
    canonicalUrl,
    h1,
    subtitle: `${pkg.seriesLabel} · ${pkg.osSupport} · ${pkg.connection}`,
    hasLcdDisplay,
    symptomSummary,
    usageSteps,
    troubleshootingTips,
    relatedModels,
    relatedArticles,
    faqs,
    categoryMeta,
  };
}

export function findLandingPageByPath(pathname: string): SeoLandingPageData | null {
  const clean = normalizeTrailingPath(pathname);
  return SEO_LANDING_PAGES.find((p) => p.path === clean) ?? null;
}

export function findBlogArticleByPath(pathname: string): BlogArticleData | null {
  const clean = normalizeTrailingPath(pathname);
  return BLOG_ARTICLES.find((a) => a.path === clean) ?? null;
}

export function findCategoryByPath(pathname: string): CategoryPageMeta | null {
  const clean = normalizeTrailingPath(pathname);
  return CATEGORY_PAGES.find((c) => c.path === clean) ?? null;
}

export function normalizeTrailingPath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const noQuery = pathname.split('?')[0].split('#')[0];
  return noQuery.endsWith('/') ? noQuery : `${noQuery}/`;
}
