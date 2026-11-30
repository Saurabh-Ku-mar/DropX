import React, {useEffect, useState} from 'react';
import {BrowserRouter, Route, Routes, useLocation} from 'react-router-dom';
import {Footer} from './components/Footer';
import {Header} from './components/Header';
import {TransferProvider} from './context/TransferContext';
import {I18nProvider} from './lib/i18n';
import {AboutPage} from './pages/AboutPage';
import {HistoryPage} from './pages/HistoryPage';
import {HomePage} from './pages/HomePage';
import {HowItWorksPage} from './pages/HowItWorksPage';
import {NotFoundPage} from './pages/NotFoundPage';
import {PrivacyPage} from './pages/PrivacyPage';
import {ReceivePage} from './pages/ReceivePage';
import {SendPage} from './pages/SendPage';
import {SessionPage} from './pages/SessionPage';
import {TermsPage} from './pages/TermsPage';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'DROPX — Free Private Peer-to-Peer File Sharing',
  '/send': 'Send Files Directly — DROPX',
  '/receive': 'Receive Files Directly — DROPX',
  '/history': 'Transfer History — DROPX',
  '/how-it-works': 'How It Works — DROPX',
  '/privacy': 'Privacy Policy — DROPX',
  '/terms': 'Terms of Service — DROPX',
  '/about': 'About DROPX — Share Directly. Stay Private.',
};

const RouteMetaSync: React.FC = () => {
  const {pathname} = useLocation();

  useEffect(() => {
    if (pathname.startsWith('/session/')) {
      document.title = 'Active P2P Session — DROPX';
    } else {
      document.title = ROUTE_TITLES[pathname] || 'Page Not Found — DROPX';
    }
    window.scrollTo(0, 0);
  }, [pathname]);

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

  return (
    <I18nProvider>
      <TransferProvider>
        <BrowserRouter>
          <RouteMetaSync />
          <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#070B14] dark:text-[#F8FAFC]">
            <Header theme={theme} toggleTheme={toggleTheme} />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/send" element={<SendPage />} />
                <Route path="/receive" element={<ReceivePage />} />
                <Route path="/session/:id" element={<SessionPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </TransferProvider>
    </I18nProvider>
  );
}
