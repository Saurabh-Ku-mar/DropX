import React, {lazy, Suspense, useEffect, useState} from 'react';
import {BrowserRouter, Route, Routes, useLocation} from 'react-router-dom';
import {Footer} from './components/Footer';
import {Header} from './components/Header';
import {TransferProvider} from './context/TransferContext';
import {BLOG_ARTICLES} from './data/blogArticles';
import {PUBLIC_SEO_ROUTES} from './data/seoRoutes';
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
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({default: m.PrivacyPage})));
const SecurityPage = lazy(() => import('./pages/SecurityPage').then((m) => ({default: m.SecurityPage})));
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({default: m.TermsPage})));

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

    if (isHindi) setLang('hi');

    const origin = window.location.origin;
    const enUrl = `${origin}${basePath}`;
    const hiUrl = `${origin}${basePath === '/' ? '/hi' : `/hi${basePath}`}`;
    const canonicalUrl = isHindi ? hiUrl : enUrl;

    let title = 'Page Not Found (404) — DROPX';
    let description = 'The page you requested could not be found on DROPX.';
    let robots = 'noindex, nofollow';

    if (basePath.startsWith('/session/') || basePath === '/session' || basePath === '/history') {
      title = basePath === '/history' ? 'Transfer History — DROPX' : 'Active P2P Session — DROPX';
      description = 'Private peer-to-peer transfer session on DROPX.';
      robots = 'noindex, nofollow';
    } else if (basePath.startsWith('/blog/')) {
      const article = BLOG_ARTICLES.find((a) => a.slug === basePath.slice('/blog/'.length));
      if (article) {
        title = article.metaTitle;
        description = article.metaDescription;
        robots = 'index, follow';
      }
    } else {
      const matched = PUBLIC_SEO_ROUTES.find((r) => r.path === basePath);
      if (matched) {
        title = isHindi ? matched.hiTitle : matched.title;
        description = isHindi ? matched.hiDescription : matched.description;
        robots = matched.robots;
      }
    }

    document.title = title;
    updateMetaTag('meta[name="description"]', 'name', 'description', description);
    updateMetaTag('meta[name="robots"]', 'name', 'robots', robots);
    updateMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    updateMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    updateMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    updateMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    updateMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    updateLinkTag('canonical', canonicalUrl);

    if (robots === 'index, follow') {
      updateLinkTag('alternate', enUrl, 'en');
      updateLinkTag('alternate', hiUrl, 'hi');
      updateLinkTag('alternate', enUrl, 'x-default');
    }

    window.scrollTo(0, 0);
  }, [pathname, setLang]);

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
    </>
  );

  return (
    <I18nProvider>
      <TransferProvider>
        <BrowserRouter>
          <RouteMetaSync />
          <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#070B14] dark:text-[#F8FAFC]">
            <Header theme={theme} toggleTheme={toggleTheme} />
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
          </div>
        </BrowserRouter>
      </TransferProvider>
    </I18nProvider>
  );
}
