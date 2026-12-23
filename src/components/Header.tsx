import React from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {Clock, FileText, Globe, Home, Moon, Printer, Send, Sun, ShieldCheck, UserCheck, LayoutGrid} from 'lucide-react';
import {useI18n} from '../lib/i18n';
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
    {to: '/csc', label: t.nav.cscHub, icon: LayoutGrid},
    {to: '/documents', label: t.nav.documents, icon: FileText},
    {to: '/print', label: t.nav.print, icon: Printer},
    {to: '/customer', label: t.nav.customer, icon: UserCheck},
    {to: '/send', label: t.nav.send, icon: Send},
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

  const handleLanguageSwitch = () => {
    const nextLang = lang === 'en' ? 'hi' : 'en';
    setLang(nextLang);
    if (!normalizedPath.startsWith('/session/')) {
      navigate(localizePath(normalizedPath, nextLang));
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#070B14]/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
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

      {/* Mobile Compact Bottom Tab Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 inset-x-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#070B14]/95"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = isActive(tab.to);
          return (
            <Link
              key={tab.to}
              to={localizePath(tab.to)}
              className={`flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-cyan-600 dark:text-[#06B6D4]'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="whitespace-nowrap">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
};
