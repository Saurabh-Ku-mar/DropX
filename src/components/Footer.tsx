import React from 'react';
import {Link} from 'react-router-dom';
import {useI18n} from '../lib/i18n';
import {DropxLogo} from './DropxLogo';

export const Footer: React.FC = () => {
  const {lang, localizePath, t} = useI18n();
  const isHi = lang === 'hi';

  return (
    <footer className="pb-safe border-t border-slate-200 bg-slate-50/70 dark:border-slate-800/80 dark:bg-[#070B14]">
      <div className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 lg:px-8 lg:pb-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs">
            <DropxLogo />
            <p className="mt-2.5 text-sm font-medium text-slate-700 dark:text-[#F8FAFC]">
              {t.footer.tagline}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
              {t.footer.founder}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-2.5 text-sm text-slate-600 sm:grid-cols-3 dark:text-[#94A3B8]">
            <Link to={localizePath('/file-sharing')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {isHi ? 'फ़ाइल शेयरिंग' : 'File Sharing'}
            </Link>
            <Link to={localizePath('/qr-file-transfer')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {isHi ? 'QR ट्रांसफर' : 'QR File Transfer'}
            </Link>
            <Link to={localizePath('/local-wifi-file-transfer')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {isHi ? 'लोकल वाई-फाई' : 'Local Wi-Fi Transfer'}
            </Link>
            <Link to={localizePath('/csc-printing')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {isHi ? 'CSC प्रिंटिंग' : 'CSC Printing'}
            </Link>
            <Link to={localizePath('/pdf-tools')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {isHi ? 'PDF टूल्स' : 'PDF Tools'}
            </Link>
            <Link to={localizePath('/how-it-works')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.howItWorks}
            </Link>
            <Link to={localizePath('/send')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.send}
            </Link>
            <Link to={localizePath('/receive')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.receive}
            </Link>
            <Link to={localizePath('/csc')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.cscHub}
            </Link>
            <Link to={localizePath('/documents')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.documents}
            </Link>
            <Link to={localizePath('/print')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.print}
            </Link>
            <Link to={localizePath('/blog')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.blog}
            </Link>
            <Link to={localizePath('/security')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              Security
            </Link>
            <Link to={localizePath('/file-handling')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              File Handling
            </Link>
            <Link to={localizePath('/privacy')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.privacy}
            </Link>
            <Link to={localizePath('/terms')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              Terms
            </Link>
            <Link to={localizePath('/about')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              {t.nav.about}
            </Link>
            <Link to={localizePath('/contact')} className="hover:text-cyan-600 dark:hover:text-[#06B6D4] transition-colors">
              Contact
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
