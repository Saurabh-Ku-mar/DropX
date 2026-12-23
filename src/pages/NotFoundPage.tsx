import React from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, BookOpen, Download, Printer, Send, Wrench} from 'lucide-react';
import {useI18n} from '../lib/i18n';

export const NotFoundPage: React.FC = () => {
  const {lang, localizePath} = useI18n();
  const isHi = lang === 'hi';

  const quickLinks = [
    {to: '/send', label: isHi ? 'फ़ाइल भेजें' : 'Send Files', icon: Send},
    {to: '/receive', label: isHi ? 'फ़ाइल प्राप्त करें' : 'Receive Files', icon: Download},
    {to: '/documents', label: isHi ? 'दस्तावेज़ टूल्स' : 'PDF Tools', icon: Wrench},
    {to: '/print', label: isHi ? 'स्मार्ट प्रिंट' : 'Smart Print', icon: Printer},
    {to: '/blog', label: isHi ? 'गाइड और ब्लॉग' : 'Guides', icon: BookOpen},
  ];

  return (
    <section className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
      <p className="font-mono text-sm font-semibold text-cyan-600 dark:text-[#06B6D4]">404</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900 dark:text-[#F8FAFC]">
        {isHi ? 'पेज नहीं मिला' : 'Page Not Found'}
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-[#94A3B8]">
        {isHi
          ? 'आप जिस पेज या अस्थायी शेयरिंग लिंक को खोज रहे हैं वह उपलब्ध नहीं है या समाप्त हो चुका है।'
          : 'The page or temporary sharing link you requested does not exist or has expired.'}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to={localizePath('/')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-5 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{isHi ? 'होम पेज पर जाएं' : 'Return Home'}</span>
        </Link>
      </div>

      <nav
        aria-label={isHi ? 'उपयोगी लिंक' : 'Helpful pages'}
        className="mt-8 flex flex-wrap items-center justify-center gap-2.5"
      >
        {quickLinks.map(({to, label, icon: Icon}) => (
          <Link
            key={to}
            to={localizePath(to)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/50 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#101A2B] dark:text-slate-200 dark:hover:text-[#06B6D4]"
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </section>
  );
};
