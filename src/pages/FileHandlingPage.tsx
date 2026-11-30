import React from 'react';
import {HardDrive} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';

export const FileHandlingPage: React.FC = () => {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: 'Home', to: '/'}, {label: 'File Handling Policy'}]} />

      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-[#2563EB]">
          <HardDrive className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            File Handling Policy
          </h1>
          <p className="text-sm text-slate-500 dark:text-[#94A3B8]">
            How DROPX reads, chunks, verifies, and streams your files without server disk storage.
          </p>
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-sm leading-relaxed text-slate-600 dark:border-slate-800/90 dark:bg-[#101A2B] dark:text-[#94A3B8]">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            1. Zero Server Disk or Cloud Bucket Storage
          </h2>
          <p>
            Files selected in DROPX are never uploaded to Amazon S3, Google Drive, Firebase Storage, Supabase Storage, or any backend database. File bytes remain strictly on the sender&apos;s device until streamed over WebRTC to an approved receiver.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            2. Memory-Safe Chunking & OPFS Reception
          </h2>
          <p>
            Sender browsers read files sequentially via <code className="font-mono text-xs">File.slice()</code> in 32 KB–128 KB blocks controlled by WebRTC <code className="font-mono text-xs">bufferedAmount</code> backpressure. Receiver browsers stream incoming chunks into the Origin Private File System (OPFS) when supported—and verify storage availability before accepting large transfers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            3. Byte-for-Byte SHA-256 Verification
          </h2>
          <p>
            Both devices compute an incremental SHA-256 hash over the exact plaintext byte stream. Only when the receiver&apos;s computed digest matches the sender&apos;s digest is the file marked <code className="font-mono text-xs">SHA-256 Verified</code>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
            4. Expiration & Tab Closure Behavior
          </h2>
          <p>
            Because no server stores your files, closing the sender browser tab, revoking the link, or letting the session TTL expire permanently ends file availability. Long-distance transfers consume internet bandwidth on both sender (upload) and receiver (download).
          </p>
        </section>
      </div>
    </div>
  );
};
