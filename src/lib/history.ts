export type TransferDirection = 'sent' | 'received';
export type TransferHistoryStatus = 'completed' | 'cancelled' | 'failed';

export interface TransferHistoryRecord {
  id: string;
  fileName: string;
  fileSize: number;
  fileCount: number;
  direction: TransferDirection;
  status: TransferHistoryStatus;
  durationMs: number;
  timestamp: number;
  peerName: string;
  mode: 'local' | 'long-distance';
  connectionType: string;
  verified: boolean;
}

const HISTORY_KEY = 'dropx_transfer_history_v1';
const HISTORY_ENABLED_KEY = 'dropx_history_enabled_v1';
const MAX_HISTORY_ITEMS = 250;

export function isHistoryEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  return window.localStorage.getItem(HISTORY_ENABLED_KEY) !== 'false';
}

export function setHistoryEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(HISTORY_ENABLED_KEY, enabled ? 'true' : 'false');
}

export function getTransferHistory(): TransferHistoryRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addTransferHistoryRecord(record: TransferHistoryRecord): void {
  if (typeof window === 'undefined' || !isHistoryEnabled()) return;
  try {
    const existing = getTransferHistory();
    const updated = [record, ...existing.filter((r) => r.id !== record.id)].slice(0, MAX_HISTORY_ITEMS);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function deleteTransferHistoryRecord(id: string): TransferHistoryRecord[] {
  const updated = getTransferHistory().filter((r) => r.id !== id);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function clearTransferHistory(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(HISTORY_KEY);
}

export function exportHistoryAsJson(records: TransferHistoryRecord[]): void {
  const blob = new Blob([JSON.stringify(records, null, 2)], {type: 'application/json'});
  triggerDownload(blob, `dropx-history-${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportHistoryAsCsv(records: TransferHistoryRecord[]): void {
  const header = ['Date', 'Direction', 'File Name', 'Total Size (Bytes)', 'File Count', 'Status', 'Duration (s)', 'Peer', 'Mode', 'Connection', 'SHA-256 Verified'];
  const rows = records.map((r) => [
    new Date(r.timestamp).toISOString(),
    r.direction,
    `"${r.fileName.replace(/"/g, '""')}"`,
    String(r.fileSize),
    String(r.fileCount),
    r.status,
    (r.durationMs / 1000).toFixed(1),
    `"${r.peerName.replace(/"/g, '""')}"`,
    r.mode,
    r.connectionType,
    r.verified ? 'Yes' : 'No',
  ]);
  const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
  const blob = new Blob([csv], {type: 'text/csv;charset=utf-8'});
  triggerDownload(blob, `dropx-history-${new Date().toISOString().slice(0, 10)}.csv`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
