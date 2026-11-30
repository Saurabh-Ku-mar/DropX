import React from 'react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {DiagnosticsCard} from '../components/DiagnosticsCard';
import {ReceivePanel} from '../components/ReceivePanel';
import {TransferMonitor} from '../components/TransferMonitor';

export const ReceivePage: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: 'Home', to: '/'}, {label: 'Receive Files'}]} />
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-[#F8FAFC]">
          Receive Files Directly
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8]">
          Enter a sharing code, paste a DROPX link, or scan the sender&apos;s QR code to start receiving.
        </p>
      </div>

      <ReceivePanel />
      <TransferMonitor />
      <DiagnosticsCard />
    </div>
  );
};
