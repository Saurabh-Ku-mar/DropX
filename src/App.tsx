import React, {lazy, Suspense, useEffect, useState} from 'react';
import {BrowserRouter, Route, Routes, useLocation} from 'react-router-dom';
import {Footer} from './components/Footer';
import {Header} from './components/Header';
import {OfflineBanner} from './components/OfflineBanner';
import {PwaEventBridge} from './components/PwaEventBridge';
import {ToastStack} from './components/ToastStack';
import {CscProvider} from './context/CscContext';
import {PwaProvider} from './context/PwaContext';
import {TransferProvider} from './context/TransferContext';
import {BLOG_ARTICLES} from './data/blogArticles';
import {SEO_LANDING_PAGES, type LandingSlug} from './data/landingPages';
import {
  HOME_FAQS_EN,
  HOME_FAQS_HI,
  OG_IMAGE_ALT_EN,
  OG_IMAGE_ALT_HI,
  OG_IMAGE_PATH,
  PRIVATE_NOINDEX_PREFIXES,
  PUBLIC_SEO_ROUTES,
} from './data/seoRoutes';
import {I18nProvider, useI18n} from './lib/i18n';
import {HomePage} from './pages/HomePage';
import {ReceivePage} from './pages/ReceivePage';
import {SendPage} from './pages/SendPage';
import {SessionPage} from './pages/SessionPage';

// Code-split secondary pages to keep initial transfer bundle fast (LCP/INP optimization)
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({default: m.AboutPage})));
const BlogArticlePage = lazy(() =>
  import('./pages/BlogArticlePage').then((m) => ({default: m.BlogArticlePage}))
);
const BlogPage = lazy(() => import('./pages/BlogPage').then((m) => ({default: m.BlogPage})));
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({default: m.ContactPage})));
const FileHandlingPage = lazy(() =>
  import('./pages/FileHandlingPage').then((m) => ({default: m.FileHandlingPage}))
);
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({default: m.HistoryPage})));
const HowItWorksPage = lazy(() =>
  import('./pages/HowItWorksPage').then((m) => ({default: m.HowItWorksPage}))
);
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({default: m.NotFoundPage})));
const OfflinePage = lazy(() => import('./pages/OfflinePage').then((m) => ({default: m.OfflinePage})));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({default: m.PrivacyPage})));
const SecurityPage = lazy(() => import('./pages/SecurityPage').then((m) => ({default: m.SecurityPage})));
const SeoLandingPage = lazy(() =>
  import('./pages/SeoLandingPage').then((m) => ({default: m.SeoLandingPage}))
);
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({default: m.TermsPage})));
const CscHubPage = lazy(() => import('./pages/CscHubPage').then((m) => ({default: m.CscHubPage})));
const DocumentToolsPage = lazy(() =>
  import('./pages/DocumentToolsPage').then((m) => ({default: m.DocumentToolsPage}))
);
const SmartPrintPage = lazy(() =>
  import('./pages/SmartPrintPage').then((m) => ({default: m.SmartPrintPage}))
);
const CustomerDashboardPage = lazy(() =>
  import('./pages/CustomerDashboardPage').then((m) => ({default: m.CustomerDashboardPage}))
);
const OperatorDashboardPage = lazy(() =>
  import('./pages/OperatorDashboardPage').then((m) => ({default: m.OperatorDashboardPage}))
);
const UpiPayPage = lazy(() =>
  import('./pages/UpiPayPage').then((m) => ({default: m.UpiPayPage}))
);
const UpiDashboardPage = lazy(() =>
  import('./pages/UpiDashboardPage').then((m) => ({default: m.UpiDashboardPage}))
);
const UpiAdminPage = lazy(() =>
  import('./pages/UpiAdminPage').then((m) => ({default: m.UpiAdminPage}))
);
const PdfEditorPage = lazy(() =>
  import('./pages/PdfEditorPage').then((m) => ({default: m.PdfEditorPage}))
);
const CscWorkspacePage = lazy(() =>
  import('./pages/CscWorkspacePage').then((m) => ({default: m.CscWorkspacePage}))
);

const RouteFallback: React.FC = () => (
  <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
    <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
    <div className="mt-4 h-4 w-96 max-w-full animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
    <div className="mt-8 h-48 w-full animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/60" />
  </div>
);

function updateMetaTag(selector: string, attrName: 'name' | 'property', attrVal: string, content: string) {
  let el = document.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrVal);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTag(selector: string) {
  document.querySelectorAll(selector).forEach((el) => el.remove());
}

function updateLinkTag(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    if (hreflang) el.hreflang = hreflang;
    document.head.appendChild(el);
  }
  el.href = href;
}

const RouteMetaSync: React.FC = () => {
  const {pathname} = useLocation();
  const {setLang} = useI18n();

  useEffect(() => {
    const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
    const isHindi = clean === '/hi' || clean.startsWith('/hi/');
    const basePath = isHindi ? (clean.slice(3) || '/') : clean;
    const lang = isHindi ? 'hi' : 'en';

    document.documentElement.lang = lang;
    if (isHindi) setLang('hi');

    const origin = window.location.origin;
    const enUrl = `${origin}${basePath}`;
    const hiUrl = `${origin}${basePath === '/' ? '/hi' : `/hi${basePath}`}`;
    const canonicalUrl = isHindi ? hiUrl : enUrl;
    const ogImageUrl = `${origin}${OG_IMAGE_PATH}`;

    let title = 'Page Not Found (404) — DropX';
    let description = 'The page you requested could not be found on DropX.';
    let keywords = '';
    let robots: 'index, follow' | 'noindex, nofollow' = 'noindex, nofollow';
    let ogType: 'website' | 'article' = 'website';
    let ogImageAlt = isHindi ? OG_IMAGE_ALT_HI : OG_IMAGE_ALT_EN;
    let routeJsonLd: unknown[] = [];

    const isPrivate = PRIVATE_NOINDEX_PREFIXES.some(
      (prefix) => basePath === prefix || basePath.startsWith(`${prefix}/`)
    );

    if (basePath === '/offline') {
      title = isHindi ? 'ऑफ़लाइन स्थिति — DropX' : 'Offline Status — DropX';
      description = isHindi
        ? 'अभी इंटरनेट उपलब्ध नहीं है। PDF टूल्स आपके डिवाइस पर लोकल चलते हैं।'
        : 'Offline status screen showing which DropX tools work without internet.';
      robots = 'noindex, nofollow';
    } else if (isPrivate) {
      title =
        basePath === '/history'
          ? 'Transfer History — DropX'
          : basePath.startsWith('/operator')
            ? 'CSC Operator Dashboard — DropX'
            : basePath.startsWith('/customer')
              ? 'Customer Dashboard — DropX'
              : basePath.startsWith('/upi/admin')
                ? 'DropX UPI Super-Admin Console — DropX'
                : basePath.startsWith('/upi/dashboard')
                  ? 'DropX UPI CSC Dashboard — DropX'
                  : basePath.startsWith('/upi')
                    ? 'DropX UPI Payments — DropX'
                    : 'Active P2P Session — DropX';
      description = 'Private workspace on DropX.';
      robots = 'noindex, nofollow';
    } else if (basePath.startsWith('/blog/')) {
      const article = BLOG_ARTICLES.find((a) => a.slug === basePath.slice('/blog/'.length));
      if (article) {
        title = article.metaTitle;
        description = article.metaDescription;
        keywords = article.keywords.join(', ');
        robots = 'index, follow';
        ogType = 'article';
        ogImageAlt = article.title;
        routeJsonLd = [
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: article.title,
            description: article.metaDescription,
            image: [ogImageUrl],
            datePublished: article.publishedAt,
            dateModified: article.updatedAt,
            inLanguage: lang,
            author: {'@type': 'Person', name: 'Saurabh Kumar'},
            publisher: {
              '@type': 'Organization',
              name: 'DropX',
              logo: {'@type': 'ImageObject', url: `${origin}/pwa-512x512.png`, width: 512, height: 512},
            },
            mainEntityOfPage: {'@type': 'WebPage', '@id': canonicalUrl},
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: isHindi ? 'होम' : 'Home',
                item: isHindi ? `${origin}/hi` : `${origin}/`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: isHindi ? 'ब्लॉग' : 'Blog',
                item: `${origin}${isHindi ? '/hi/blog' : '/blog'}`,
              },
              {'@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl},
            ],
          },
        ];
        if (article.faqs && article.faqs.length > 0) {
          routeJsonLd.push({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: article.faqs.map((faq) => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: {'@type': 'Answer', text: faq.answer},
            })),
          });
        }
      }
    } else {
      const matched = PUBLIC_SEO_ROUTES.find((r) => r.path === basePath);
      if (matched) {
        title = isHindi ? matched.hiTitle : matched.title;
        description = isHindi ? matched.hiDescription : matched.description;
        keywords = isHindi ? matched.hiKeywords : matched.keywords;
        robots = matched.robots;
        ogType = matched.ogType || 'website';

        if (basePath === '/') {
          const homeFaqs = isHindi ? HOME_FAQS_HI : HOME_FAQS_EN;
          routeJsonLd = [
            {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: homeFaqs.map((faq) => ({
                '@type': 'Question',
                name: faq.q,
                acceptedAnswer: {'@type': 'Answer', text: faq.a},
              })),
            },
          ];
        } else {
          routeJsonLd = [
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: isHindi ? 'होम' : 'Home',
                  item: isHindi ? `${origin}/hi` : `${origin}/`,
                },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: isHindi ? matched.hiBreadcrumbLabel : matched.breadcrumbLabel,
                  item: canonicalUrl,
                },
              ],
            },
          ];
          const landingSlug = basePath.slice(1) as LandingSlug;
          const landing = SEO_LANDING_PAGES[landingSlug];
          if (landing) {
            const landingFaqs = isHindi ? landing.hi.faqs : landing.en.faqs;
            if (landingFaqs.length > 0) {
              routeJsonLd.push({
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: landingFaqs.map((faq) => ({
                  '@type': 'Question',
                  name: faq.q,
                  acceptedAnswer: {'@type': 'Answer', text: faq.a},
                })),
              });
            }
          }
        }
      }
    }

    document.title = title;
    updateMetaTag('meta[name="description"]', 'name', 'description', description);
    if (keywords) {
      updateMetaTag('meta[name="keywords"]', 'name', 'keywords', keywords);
    } else {
      removeMetaTag('meta[name="keywords"]');
    }
    updateMetaTag('meta[name="robots"]', 'name', 'robots', robots);
    updateMetaTag('meta[name="googlebot"]', 'name', 'googlebot', robots);
    updateMetaTag('meta[property="og:type"]', 'property', 'og:type', ogType);
    updateMetaTag('meta[property="og:locale"]', 'property', 'og:locale', isHindi ? 'hi_IN' : 'en_US');
    updateMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    updateMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    updateMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    updateMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImageUrl);
    updateMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', ogImageAlt);
    updateMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    updateMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    updateMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImageUrl);
    updateMetaTag('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', ogImageAlt);
    updateLinkTag('canonical', canonicalUrl);

    if (robots === 'index, follow') {
      updateMetaTag('meta[property="og:locale:alternate"]', 'property', 'og:locale:alternate', isHindi ? 'en_US' : 'hi_IN');
      updateLinkTag('alternate', enUrl, 'en');
      updateLinkTag('alternate', hiUrl, 'hi');
      updateLinkTag('alternate', enUrl, 'x-default');
    } else {
      removeMetaTag('meta[property="og:locale:alternate"]');
      document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
    }

    const dynamicSchemaId = 'dropx-route-jsonld';
    document.getElementById(dynamicSchemaId)?.remove();
    if (routeJsonLd.length > 0 && robots === 'index, follow') {
      const schemaScript = document.createElement('script');
      schemaScript.id = dynamicSchemaId;
      schemaScript.type = 'application/ld+json';
      schemaScript.textContent = JSON.stringify({'@context': 'https://schema.org', '@graph': routeJsonLd});
      document.head.appendChild(schemaScript);
    }

    window.scrollTo(0, 0);
  }, [pathname, setLang]);

  // Optional Google Search Console verification tag (only emitted when VITE_GSC_SITE_VERIFICATION is set)
  useEffect(() => {
    const gscToken = import.meta.env.VITE_GSC_SITE_VERIFICATION as string | undefined;
    if (gscToken && gscToken.trim()) {
      updateMetaTag('meta[name="google-site-verification"]', 'name', 'google-site-verification', gscToken.trim());
    }
  }, []);

  // Optional privacy-friendly GA4 loaded during idle time without interfering with P2P transfers
  useEffect(() => {
    const gaId = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined;
    if (!gaId || !gaId.trim() || window.location.pathname.startsWith('/session/')) return;
    const loadAnalytics = () => {
      if (document.getElementById('dropx-ga-script')) return;
      const script = document.createElement('script');
      script.id = 'dropx-ga-script';
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId.trim())}`;
      document.head.appendChild(script);
      const win = window as unknown as {dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void};
      win.dataLayer = win.dataLayer || [];
      win.gtag = function gtag(...args: unknown[]) {
        win.dataLayer?.push(args);
      };
      win.gtag('js', new Date());
      win.gtag('config', gaId.trim(), {anonymize_ip: true});
    };

    const idleWin = window as unknown as {requestIdleCallback?: (cb: () => void) => number};
    if (idleWin.requestIdleCallback) {
      idleWin.requestIdleCallback(loadAnalytics);
    } else {
      setTimeout(loadAnalytics, 2500);
    }
  }, []);

  return null;
};

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem('dropx_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('dropx_theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#070B14' : '#F8FAFC');
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const sharedRoutes = (prefix = '') => (
    <>
      <Route path={`${prefix}/`} element={<HomePage />} />
      <Route path={`${prefix}/file-sharing`} element={<SeoLandingPage slug="file-sharing" />} />
      <Route path={`${prefix}/qr-file-transfer`} element={<SeoLandingPage slug="qr-file-transfer" />} />
      <Route path={`${prefix}/local-wifi-file-transfer`} element={<SeoLandingPage slug="local-wifi-file-transfer" />} />
      <Route path={`${prefix}/csc-printing`} element={<SeoLandingPage slug="csc-printing" />} />
      <Route path={`${prefix}/pdf-tools`} element={<SeoLandingPage slug="pdf-tools" />} />
      <Route path={`${prefix}/send`} element={<SendPage />} />
      <Route path={`${prefix}/receive`} element={<ReceivePage />} />
      <Route path={`${prefix}/history`} element={<HistoryPage />} />
      <Route path={`${prefix}/how-it-works`} element={<HowItWorksPage />} />
      <Route path={`${prefix}/privacy`} element={<PrivacyPage />} />
      <Route path={`${prefix}/security`} element={<SecurityPage />} />
      <Route path={`${prefix}/file-handling`} element={<FileHandlingPage />} />
      <Route path={`${prefix}/terms`} element={<TermsPage />} />
      <Route path={`${prefix}/about`} element={<AboutPage />} />
      <Route path={`${prefix}/contact`} element={<ContactPage />} />
      <Route path={`${prefix}/blog`} element={<BlogPage />} />
      <Route path={`${prefix}/blog/:slug`} element={<BlogArticlePage />} />
      <Route path={`${prefix}/csc`} element={<CscHubPage />} />
      <Route path={`${prefix}/csc/workspace`} element={<CscWorkspacePage />} />
      <Route path={`${prefix}/documents`} element={<DocumentToolsPage />} />
      <Route path={`${prefix}/pdf-editor`} element={<PdfEditorPage />} />
      <Route path={`${prefix}/print`} element={<SmartPrintPage />} />
      <Route path={`${prefix}/customer`} element={<CustomerDashboardPage />} />
      <Route path={`${prefix}/operator`} element={<OperatorDashboardPage />} />
      <Route path={`${prefix}/upi`} element={<UpiPayPage />} />
      <Route path={`${prefix}/upi/dashboard`} element={<UpiDashboardPage />} />
      <Route path={`${prefix}/upi/admin`} element={<UpiAdminPage />} />
      <Route path={`${prefix}/offline`} element={<OfflinePage />} />
    </>
  );

  return (
    <I18nProvider>
      <PwaProvider>
        <CscProvider>
          <TransferProvider>
            <BrowserRouter>
              <RouteMetaSync />
              <PwaEventBridge />
              <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#070B14] dark:text-[#F8FAFC]">
                <Header theme={theme} toggleTheme={toggleTheme} />
                <OfflineBanner />
                <main className="flex-1">
                  <Suspense fallback={<RouteFallback />}>
                    <Routes>
                      {sharedRoutes('')}
                      <Route path="/hi" element={<HomePage />} />
                      {sharedRoutes('/hi')}
                      <Route path="/session/:id" element={<SessionPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </Suspense>
                </main>
                <Footer />
                <ToastStack />
              </div>
            </BrowserRouter>
          </TransferProvider>
        </CscProvider>
      </PwaProvider>
    </I18nProvider>
  );
}
