import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import {BLOG_ARTICLES} from '../src/data/blogArticles.ts';
import {SEO_LANDING_PAGES, type LandingSlug} from '../src/data/landingPages.ts';
import {
  HOME_FAQS_EN,
  HOME_FAQS_HI,
  PUBLIC_SEO_ROUTES,
  SITE_DEFAULT_ORIGIN,
} from '../src/data/seoRoutes.ts';
import {injectSeoIntoHtml, resolveSeoForPath} from '../server/seo.ts';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveOrigin(): string {
  const originArg = process.argv.find((arg) => arg.startsWith('--origin='));
  if (originArg) {
    return originArg.slice('--origin='.length).trim().replace(/\/+$/, '');
  }
  const envOrigin = process.env.VITE_APP_URL || process.env.APP_URL;
  if (envOrigin && envOrigin.trim()) {
    const cleaned = envOrigin.trim().replace(/\/+$/, '');
    const isPreviewHost =
      cleaned.includes('MY_APP_URL') ||
      cleaned.includes('localhost') ||
      cleaned.includes('127.0.0.1') ||
      cleaned.includes('.run.app');
    if (!isPreviewHost) return cleaned;
  }
  return SITE_DEFAULT_ORIGIN;
}

function buildNavHtml(lang: 'en' | 'hi'): string {
  const p = (route: string) => (lang === 'hi' ? (route === '/' ? '/hi' : `/hi${route}`) : route);
  const items =
    lang === 'hi'
      ? [
          ['/', 'होम'],
          ['/file-sharing', 'फ़ाइल शेयरिंग'],
          ['/qr-file-transfer', 'QR ट्रांसफर'],
          ['/local-wifi-file-transfer', 'लोकल वाई-फाई'],
          ['/csc-printing', 'CSC प्रिंटिंग'],
          ['/pdf-tools', 'PDF टूल्स'],
          ['/how-it-works', 'कैसे काम करता है'],
          ['/blog', 'ब्लॉग'],
        ]
      : [
          ['/', 'Home'],
          ['/file-sharing', 'File Sharing'],
          ['/qr-file-transfer', 'QR Transfer'],
          ['/local-wifi-file-transfer', 'Local Wi-Fi'],
          ['/csc-printing', 'CSC Printing'],
          ['/pdf-tools', 'PDF Tools'],
          ['/how-it-works', 'How It Works'],
          ['/blog', 'Guides'],
        ];
  return `<header class="border-b border-slate-800/80 bg-[#070B14] px-4 py-4">
  <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
    <a href="${p('/')}" class="text-lg font-extrabold tracking-tight text-white">DropX</a>
    <nav aria-label="Main Navigation" class="flex flex-wrap gap-4 text-sm text-slate-300">
      ${items.map(([href, label]) => `<a href="${p(href)}">${escapeHtml(label)}</a>`).join('\n      ')}
    </nav>
  </div>
</header>`;
}

function buildFooterHtml(lang: 'en' | 'hi'): string {
  const p = (route: string) => (lang === 'hi' ? (route === '/' ? '/hi' : `/hi${route}`) : route);
  return `<footer class="border-t border-slate-800/80 bg-[#070B14] px-4 py-8 text-xs text-slate-400">
  <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
    <p>DropX — ${lang === 'hi' ? 'सीधे शेयर करें। निजी रहें।' : 'Share Directly. Stay Private.'}</p>
    <nav class="flex flex-wrap gap-4">
      <a href="${p('/send')}">${lang === 'hi' ? 'फ़ाइल भेजें' : 'Send'}</a>
      <a href="${p('/receive')}">${lang === 'hi' ? 'फ़ाइल प्राप्त करें' : 'Receive'}</a>
      <a href="${p('/documents')}">${lang === 'hi' ? 'दस्तावेज़ टूल्स' : 'Documents'}</a>
      <a href="${p('/print')}">${lang === 'hi' ? 'स्मार्ट प्रिंट' : 'Smart Print'}</a>
      <a href="${p('/security')}">${lang === 'hi' ? 'सुरक्षा' : 'Security'}</a>
      <a href="${p('/privacy')}">${lang === 'hi' ? 'गोपनीयता' : 'Privacy'}</a>
      <a href="${p('/contact')}">${lang === 'hi' ? 'संपर्क करें' : 'Contact'}</a>
    </nav>
  </div>
</footer>`;
}

function buildRouteBodyHtml(basePath: string, lang: 'en' | 'hi', title: string, description: string): string {
  const p = (route: string) => (lang === 'hi' ? (route === '/' ? '/hi' : `/hi${route}`) : route);
  const isHi = lang === 'hi';

  if (basePath === '/') {
    const faqs = isHi ? HOME_FAQS_HI : HOME_FAQS_EN;
    return `${buildNavHtml(lang)}
<main class="mx-auto max-w-5xl space-y-8 px-4 py-12 text-slate-200">
  <section>
    <h1 class="text-3xl font-extrabold text-white">${escapeHtml(title)}</h1>
    <p class="mt-3 max-w-2xl text-base text-slate-300">${escapeHtml(description)}</p>
    <ul class="mt-6 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
      <li><a href="${p('/file-sharing')}" class="text-cyan-400 underline">${isHi ? 'मुफ़्त ऑनलाइन फ़ाइल शेयरिंग' : 'Free Online File Sharing'}</a></li>
      <li><a href="${p('/qr-file-transfer')}" class="text-cyan-400 underline">${isHi ? 'QR कोड फ़ाइल ट्रांसफर' : 'QR Code File Transfer'}</a></li>
      <li><a href="${p('/local-wifi-file-transfer')}" class="text-cyan-400 underline">${isHi ? 'लोकल वाई-फाई फ़ाइल ट्रांसफर' : 'Local Wi-Fi File Transfer'}</a></li>
      <li><a href="${p('/csc-printing')}" class="text-cyan-400 underline">${isHi ? 'CSC दस्तावेज़ प्रिंटिंग' : 'CSC Document Printing'}</a></li>
      <li><a href="${p('/pdf-tools')}" class="text-cyan-400 underline">${isHi ? 'ब्राउज़र PDF टूल्स' : 'Browser PDF Tools'}</a></li>
      <li><a href="${p('/how-it-works')}" class="text-cyan-400 underline">${isHi ? 'DropX कैसे काम करता है' : 'How DropX Works'}</a></li>
    </ul>
  </section>
  <section>
    <h2 class="text-xl font-bold text-white">${isHi ? 'अक्सर पूछे जाने वाले प्रश्न' : 'Frequently Asked Questions'}</h2>
    <dl class="mt-4 space-y-4">
      ${faqs.map((f) => `<div><dt class="font-semibold text-white">${escapeHtml(f.q)}</dt><dd class="mt-1 text-sm text-slate-300">${escapeHtml(f.a)}</dd></div>`).join('\n      ')}
    </dl>
  </section>
</main>
${buildFooterHtml(lang)}`;
  }

  const landingSlug = basePath.slice(1) as LandingSlug;
  const landing = SEO_LANDING_PAGES[landingSlug];
  if (landing) {
    const copy = isHi ? landing.hi : landing.en;
    return `${buildNavHtml(lang)}
<main class="mx-auto max-w-5xl space-y-8 px-4 py-12 text-slate-200">
  <section>
    <p class="text-xs font-semibold uppercase text-cyan-400">${escapeHtml(copy.eyebrow)}</p>
    <h1 class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(copy.h1)}</h1>
    <p class="mt-3 max-w-2xl text-base text-slate-300">${escapeHtml(copy.intro)}</p>
  </section>
  <section>
    <h2 class="text-xl font-bold text-white">${escapeHtml(copy.stepsHeading)}</h2>
    <ol class="mt-3 space-y-2 text-sm text-slate-300">
      ${copy.steps.map((s) => `<li><strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.body)}</li>`).join('\n      ')}
    </ol>
  </section>
  <section>
    <h2 class="text-xl font-bold text-white">${escapeHtml(copy.availabilityHeading)}</h2>
    <ul class="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
      ${copy.availableNow.map((line) => `<li>${escapeHtml(line)}</li>`).join('\n      ')}
    </ul>
  </section>
  <section>
    <h2 class="text-xl font-bold text-white">${escapeHtml(copy.faqHeading)}</h2>
    <dl class="mt-3 space-y-3">
      ${copy.faqs.map((f) => `<div><dt class="font-semibold text-white">${escapeHtml(f.q)}</dt><dd class="mt-1 text-sm text-slate-300">${escapeHtml(f.a)}</dd></div>`).join('\n      ')}
    </dl>
  </section>
</main>
${buildFooterHtml(lang)}`;
  }

  if (basePath.startsWith('/blog/')) {
    const slug = basePath.slice('/blog/'.length);
    const article = BLOG_ARTICLES.find((a) => a.slug === slug);
    if (article) {
      return `${buildNavHtml(lang)}
<main class="mx-auto max-w-4xl space-y-6 px-4 py-12 text-slate-200">
  <article>
    <p class="text-xs font-semibold text-cyan-400">${escapeHtml(article.category)} · ${escapeHtml(article.readTime)}</p>
    <h1 class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(article.title)}</h1>
    <p class="mt-3 text-base text-slate-300">${escapeHtml(article.excerpt)}</p>
    ${article.sections
      .map(
        (sec) => `<section class="mt-6 space-y-2">
      <h2 class="text-xl font-bold text-white">${escapeHtml(sec.heading)}</h2>
      ${sec.paragraphs.map((para) => `<p class="text-sm text-slate-300">${escapeHtml(para)}</p>`).join('\n      ')}
      ${sec.bullets ? `<ul class="list-disc space-y-1 pl-5 text-sm text-slate-300">${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
    </section>`
      )
      .join('\n    ')}
  </article>
</main>
${buildFooterHtml(lang)}`;
    }
  }

  return `${buildNavHtml(lang)}
<main class="mx-auto max-w-4xl space-y-4 px-4 py-12 text-slate-200">
  <h1 class="text-3xl font-extrabold text-white">${escapeHtml(title)}</h1>
  <p class="text-base text-slate-300">${escapeHtml(description)}</p>
</main>
${buildFooterHtml(lang)}`;
}

function replaceRootInnerHtml(html: string, innerHtml: string): string {
  const startMarker = '<div id="root">';
  const endMarker = '<script type="module"';
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker, startIdx);
  if (startIdx === -1 || endIdx === -1) return html;
  return `${html.slice(0, startIdx + startMarker.length)}\n${innerHtml}\n    </div>\n    ${html.slice(endIdx)}`;
}

function writePrerenderedFile(routePath: string, html: string) {
  const targetPath =
    routePath === '/'
      ? path.join(DIST_DIR, 'index.html')
      : path.join(DIST_DIR, routePath.replace(/^\/+/, ''), 'index.html');
  fs.mkdirSync(path.dirname(targetPath), {recursive: true});
  fs.writeFileSync(targetPath, html, 'utf-8');
}

function main() {
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }

  const origin = resolveOrigin();
  const baseTemplate = fs.readFileSync(indexPath, 'utf-8');

  // Preserve a clean noindex SPA shell for private dynamic routes (/session/*, /operator, /customer, /history)
  const privateSeo = resolveSeoForPath('/session/private', origin);
  const privateShell = replaceRootInnerHtml(
    injectSeoIntoHtml(baseTemplate, {
      ...privateSeo,
      title: 'DropX Private Workspace',
      description: 'Private workspace on DropX.',
    }),
    '<div class="p-8 text-center text-sm text-slate-400">Loading DropX…</div>'
  );
  fs.writeFileSync(path.join(DIST_DIR, '_spa.html'), privateShell, 'utf-8');

  const publicPaths: string[] = [];
  for (const route of PUBLIC_SEO_ROUTES) {
    if (route.robots !== 'index, follow') continue;
    publicPaths.push(route.path);
    publicPaths.push(route.path === '/' ? '/hi' : `/hi${route.path}`);
  }
  for (const article of BLOG_ARTICLES) {
    publicPaths.push(`/blog/${article.slug}`);
    publicPaths.push(`/hi/blog/${article.slug}`);
  }

  for (const routePath of publicPaths) {
    const isHindi = routePath === '/hi' || routePath.startsWith('/hi/');
    const basePath = isHindi ? routePath.slice(3) || '/' : routePath;
    const seo = resolveSeoForPath(routePath, origin);
    const bodyHtml = buildRouteBodyHtml(basePath, seo.lang, seo.title, seo.description);
    const html = replaceRootInnerHtml(injectSeoIntoHtml(baseTemplate, seo), bodyHtml);
    writePrerenderedFile(routePath, html);
  }

  // Generate true 404.html for Vercel
  const notFoundSeo = resolveSeoForPath('/404-not-found', origin);
  const notFoundHtml = replaceRootInnerHtml(
    injectSeoIntoHtml(baseTemplate, notFoundSeo),
    `${buildNavHtml('en')}<main class="mx-auto max-w-2xl px-4 py-20 text-center text-slate-200"><h1 class="text-3xl font-extrabold text-white">404 — Page Not Found</h1><p class="mt-3 text-sm text-slate-400">The page or sharing link you requested does not exist.</p><p class="mt-6"><a href="/" class="text-cyan-400 underline">Return to DropX Home</a></p></main>${buildFooterHtml('en')}`
  );
  fs.writeFileSync(path.join(DIST_DIR, '404.html'), notFoundHtml, 'utf-8');

  console.log(
    `Prerendered ${publicPaths.length} static public HTML pages, dist/_spa.html (noindex shell), and dist/404.html for ${origin}`
  );
}

main();
