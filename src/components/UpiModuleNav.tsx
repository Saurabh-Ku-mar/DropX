import React from 'react';
import {Link, useLocation} from 'react-router-dom';
import {AlertTriangle, Database, LayoutDashboard, QrCode, ShieldCheck} from 'lucide-react';
import {useI18n} from '../lib/i18n';
import {getUpiCopy} from '../lib/upiCopy';

interface UpiModuleNavProps {
  testMode?: boolean;
  storageMode?: 'neon_postgres' | 'test_memory';
}

export const UpiModuleNav: React.FC<UpiModuleNavProps> = ({testMode, storageMode}) => {
  const {lang, localizePath} = useI18n();
  const location = useLocation();
  const copy = getUpiCopy(lang);

  const normalized = location.pathname.startsWith('/hi/')
    ? location.pathname.slice(3)
    : location.pathname === '/hi'
      ? '/'
      : location.pathname;

  const tabs = [
    {to: '/upi', label: copy.navPay, icon: QrCode, active: normalized === '/upi'},
    {
      to: '/upi/dashboard',
      label: copy.navDashboard,
      icon: LayoutDashboard,
      active: normalized.startsWith('/upi/dashboard'),
    },
    {
      to: '/upi/admin',
      label: copy.navAdmin,
      icon: ShieldCheck,
      active: normalized.startsWith('/upi/admin'),
    },
  ];

  return (
    <div className="space-y-3">
      {/* Compact section nav */}
      <nav
        aria-label="DropX UPI navigation"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800"
      >
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.to}
                to={localizePath(tab.to)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                  tab.active
                    ? 'border-cyan-500/50 bg-cyan-50 text-cyan-800 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-[#06B6D4]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>

        {storageMode === 'test_memory' && (
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <Database className="h-3.5 w-3.5 text-amber-500" />
            <span>{lang === 'hi' ? 'अस्थायी प्रीव्यू स्टोरेज' : 'In-memory preview storage'}</span>
          </div>
        )}
      </nav>

      {/* Honest TEST MODE notice */}
      {testMode && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-50/90 px-4 py-3 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="min-w-0 space-y-0.5 text-xs leading-relaxed">
            <p className="font-semibold">{copy.testModeTitle}</p>
            <p className="text-amber-900/90 dark:text-amber-200/85">{copy.testModeDesc}</p>
            {storageMode === 'test_memory' && (
              <p className="text-amber-900/80 dark:text-amber-200/75">{copy.memoryStorageNote}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
