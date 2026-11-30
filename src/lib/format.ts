export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i === 0 ? 0 : dm)} ${sizes[i]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 B/s';
  return `${formatBytes(bytesPerSec, 1)}/s`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '--';
  if (seconds < 1) return '< 1s';
  const s = Math.floor(seconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatDateTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export type FileCategory = 'image' | 'video' | 'audio' | 'archive' | 'document' | 'code' | 'other';

export function detectFileCategory(mimeType: string, fileName: string): FileCategory {
  const mime = mimeType.toLowerCase();
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mkv', 'mov', 'avi'].includes(ext)) {
    return 'video';
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac'].includes(ext)) {
    return 'audio';
  }
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(ext) || mime.includes('zip') || mime.includes('compressed')) {
    return 'archive';
  }
  if (['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'md', 'csv'].includes(ext) || mime.includes('pdf') || mime.includes('text/')) {
    return 'document';
  }
  if (['js', 'ts', 'tsx', 'jsx', 'py', 'go', 'rs', 'java', 'cpp', 'c', 'json', 'html', 'css', 'yaml', 'yml'].includes(ext)) {
    return 'code';
  }
  return 'other';
}

export function getDefaultDeviceName(): string {
  const saved = typeof window !== 'undefined' ? window.localStorage.getItem('dropx_device_name') : null;
  if (saved && saved.trim()) return saved.trim().slice(0, 48);

  if (typeof navigator === 'undefined') return 'Web Device';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android Device';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Macintosh/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Linux/i.test(ua)) return 'Linux Workstation';
  return 'Web Browser';
}

export function saveDeviceName(name: string): string {
  const cleaned = name.trim().slice(0, 48) || 'Web Device';
  if (typeof window !== 'undefined') {
    window.localStorage.setItem('dropx_device_name', cleaned);
  }
  return cleaned;
}

export function extractSessionIdFromInput(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('http://') || trimmed.includes('https://') || trimmed.includes('/session/')) {
      const url = trimmed.startsWith('http') ? new URL(trimmed) : new URL(trimmed, 'https://dropx.local');
      const parts = url.pathname.split('/').filter(Boolean);
      const sessionIdx = parts.indexOf('session');
      if (sessionIdx !== -1 && parts[sessionIdx + 1]) {
        return parts[sessionIdx + 1].toUpperCase().replace(/[^A-Z0-9]/g, '');
      }
    }
  } catch {
    // Fall through to raw code parsing
  }
  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');
}
