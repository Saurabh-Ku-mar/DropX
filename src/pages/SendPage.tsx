import React from 'react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {ModeSelectorBanner} from '../components/ModeSelectorBanner';
import {SendPanel} from '../components/SendPanel';
import {TransferMonitor} from '../components/TransferMonitor';

export const SendPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: 'Home', to: '/'}, {label: 'Send Files'}]} />
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-[#F8FAFC]">
          Send Files Directly
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8]">
          Select files or folders, configure session permissions, and share your QR code or temporary link.
        </p>
      </div>

      <ModeSelectorBanner />
      <SendPanel />
      <TransferMonitor />
    </div>
  );
};
