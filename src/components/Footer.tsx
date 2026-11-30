import React from 'react';
import {Link} from 'react-router-dom';
import {useI18n} from '../lib/i18n';
import {DropxLogo} from './DropxLogo';

export const Footer: React.FC = () => {
  const {t} = useI18n();

  return (
    <footer className="border-t border-slate-200 bg-slate-50/70 pb-20 lg:pb-10 dark:border-slate-800/80 dark:bg-[#070B14]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div>
            <DropxLogo />
            <p className="mt-2.5 text-sm font-medium text-slate-700 dark:text-[#F8FAFC]">
              {t.footer.tagline}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              {t.footer.founder}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600 dark:text-[#94A3B8]">
            <Link to="/send" className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.send}
            </Link>
            <Link to="/receive" className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.receive}
            </Link>
            <Link to="/history" className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.history}
            </Link>
            <Link to="/how-it-works" className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.howItWorks}
            </Link>
            <Link to="/privacy" className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.privacy}
            </Link>
            <Link to="/terms" className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              Terms
            </Link>
            <Link to="/about" className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.about}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
