import React, {useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {
  Clock,
  FileText,
  Globe,
  Home,
  Menu,
  Moon,
  Printer,
  Send,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {usePwa} from '../context/PwaContext';
import {useI18n} from '../lib/i18n';
import {AppMenuSheet} from './AppMenuSheet';
import {DropxLogo} from './DropxLogo';
import {PWAInstallButton} from './PWAInstallButton';

interface HeaderProps {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({theme, toggleTheme}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {lang, setLang, localizePath, t} = useI18n();
  const {updateReady} = usePwa();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    {to: '/', label: t.nav.home},
    {to: '/csc', label: t.nav.cscHub},
    {to: '/documents', label: t.nav.documents},
    {to: '/print', label: t.nav.print},
    {to: '/send', label: t.nav.send},
    {to: '/receive', label: t.nav.receive},
    {to: '/operator', label: t.nav.operator},
  ];

  const mobileTabs = [
    {to: '/', label: t.nav.home, icon: Home},
    {to: '/send', label: t.pwa.sendTab, icon: Send},
    {to: '/documents', label: t.pwa.pdfTab, icon: FileText},
    {to: '/print', label: t.pwa.printTab, icon: Printer},
  ];

  const normalizedPath = location.pathname.startsWith('/hi/')
    ? location.pathname.slice(3)
    : location.pathname === '/hi'
      ? '/'
      : location.pathname;

  const isActive = (path: string) => {
    if (path === '/') return normalizedPath === '/';
    return normalizedPath.startsWith(path);
  };

  const isMenuRouteActive =
    isActive('/receive') ||
    isActive('/csc') ||
    isActive('/customer') ||
    isActive('/operator') ||
    isActive('/history') ||
    isActive('/offline');

  const handleLanguageSwitch = () => {
    const nextLang = lang === 'en' ? 'hi' : 'en';
    setLang(nextLang);
    if (!normalizedPath.startsWith('/session/')) {
      navigate(localizePath(normalizedPath, nextLang));
    }
  };

  return (
    <>
      <header className="pt-safe sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#070B14]/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-6 sm:px-6 lg:px-8">
          <Link
            to={localizePath('/')}
            className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-lg"
          >
            <DropxLogo />
          </Link>

          <nav aria-label="Main Navigation" className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={localizePath(item.to)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                  isActive(item.to)
                    ? 'text-cyan-600 dark:text-[#06B6D4] underline decoration-2 underline-offset-8'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={handleLanguageSwitch}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Switch language"
              title={lang === 'en' ? 'Switch to Hindi' : 'Switch to English'}
            >
              <Globe className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
              <span>{lang === 'en' ? 'EN' : 'HI'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] shrink-0 cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-cyan-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
            </button>

            <Link
              to={localizePath('/history')}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] whitespace-nowrap shrink-0"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{t.nav.history}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t.pwa.menuTitle}
              className="relative hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#0B1220] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] shrink-0 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
              {updateReady && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-cyan-500" />
              )}
            </button>

            <Link
              to={localizePath('/send')}
              className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.nav.startSharing}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Compact 5-Tab Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="pb-safe no-print fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#070B14]/95"
      >
        <div className="grid grid-cols-5 px-1 py-1">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab.to);
            return (
              <Link
                key={tab.to}
                to={localizePath(tab.to)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-cyan-600 dark:text-[#06B6D4]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-6 rounded-full bg-cyan-600 dark:bg-[#06B6D4]" />
                )}
                <Icon className="h-[18px] w-[18px]" />
                <span className="whitespace-nowrap">{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t.pwa.menuTitle}
            className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-medium transition-colors cursor-pointer ${
              isMenuRouteActive || menuOpen
                ? 'text-cyan-600 dark:text-[#06B6D4]'
                : 'text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <span className="relative">
              <Menu className="h-[18px] w-[18px]" />
              {updateReady && (
                <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-cyan-500" />
              )}
            </span>
            <span className="whitespace-nowrap">{t.pwa.menu}</span>
          </button>
        </div>
      </nav>

      <AppMenuSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        theme={theme}
        toggleTheme={toggleTheme}
      />
    </>
  );
};
