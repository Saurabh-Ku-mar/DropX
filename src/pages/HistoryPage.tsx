import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Download,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {formatBytes, formatDateTime, formatDuration} from '../lib/format';
import {
  clearTransferHistory,
  deleteTransferHistoryRecord,
  exportHistoryAsCsv,
  exportHistoryAsJson,
  getTransferHistory,
  isHistoryEnabled,
  setHistoryEnabled,
  TransferHistoryRecord,
} from '../lib/history';

export const HistoryPage: React.FC = () => {
  const [records, setRecords] = useState<TransferHistoryRecord[]>(() => getTransferHistory());
  const [enabled, setEnabled] = useState<boolean>(() => isHistoryEnabled());
  const [query, setQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'sent' | 'received'>('all');

  const handleToggleEnabled = () => {
    const next = !enabled;
    setHistoryEnabled(next);
    setEnabled(next);
  };

  const handleDelete = (id: string) => {
    setRecords(deleteTransferHistoryRecord(id));
  };

  const handleClearAll = () => {
    clearTransferHistory();
    setRecords([]);
  };

  const filtered = records.filter((r) => {
    if (directionFilter !== 'all' && r.direction !== directionFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        r.fileName.toLowerCase().includes(q) ||
        r.peerName.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-[#F8FAFC]">
            Local Transfer History
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
            Stored strictly in your browser&apos;s local storage. File contents are never stored.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleEnabled}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
              enabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-300'
            }`}
          >
            <span>{enabled ? 'History Recording: On' : 'History Recording: Off'}</span>
          </button>

          {records.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => exportHistoryAsCsv(records)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => exportHistoryAsJson(records)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-200 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 text-xs font-medium text-red-600 hover:bg-red-500/20 dark:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear All</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search filename or device..."
            className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-800 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#0B1220]">
          {(['all', 'sent', 'received'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setDirectionFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                directionFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101A2B] dark:text-[#F8FAFC]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* List or Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800/90 dark:bg-[#101A2B]">
          <Clock className="mx-auto h-8 w-8 text-slate-400" />
          <h2 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
            No transfer records yet
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#94A3B8]">
            Completed, cancelled, or failed transfers appear here locally on this device.
          </p>
          <Link
            to="/send"
            className="mt-5 inline-flex min-h-[42px] items-center rounded-xl bg-cyan-600 px-5 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]"
          >
            Start a Transfer
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800/90 dark:bg-[#101A2B]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800 dark:text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3 font-medium">File</th>
                <th className="px-4 py-3 font-medium">Direction</th>
                <th className="px-4 py-3 font-medium">Size</th>
                <th className="px-4 py-3 font-medium">Peer</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Duration</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-[#0B1220]/70">
                  <td className="max-w-[220px] truncate px-4 py-3 font-medium text-slate-900 dark:text-[#F8FAFC]">
                    {rec.fileName}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-xs font-medium capitalize text-slate-700 dark:text-slate-300">
                      {rec.direction === 'sent' ? (
                        <ArrowUpRight className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
                      ) : (
                        <ArrowDownLeft className="h-3.5 w-3.5 text-blue-600 dark:text-[#2563EB]" />
                      )}
                      {rec.direction}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                    {formatBytes(rec.fileSize)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-[#94A3B8] whitespace-nowrap">
                    {rec.peerName}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold capitalize ${
                        rec.status === 'completed'
                          ? 'text-emerald-600 dark:text-[#22C55E]'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {rec.verified && <ShieldCheck className="h-3.5 w-3.5" />}
                      {rec.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                    {formatDuration(rec.durationMs / 1000)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
                    {formatDateTime(rec.timestamp)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(rec.id)}
                      aria-label={`Delete record ${rec.fileName}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-500 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
