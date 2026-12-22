import type { HunterWithFiles } from '../types';

export function daysUntil(dateStr: string): number {
  if (!dateStr) return 9999;
  const target = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export type ExpirySeverity = 'expired' | 'urgent' | 'upcoming' | 'normal';

export function getExpirySeverity(days: number, thresholdDays = 30): ExpirySeverity {
  if (days < 0) return 'expired';
  if (days <= thresholdDays) return 'urgent';
  if (days <= 60) return 'upcoming';
  return 'normal';
}

export function formatRemainingLabel(days: number): string {
  if (days < 0) return `${Math.abs(days)} kun o‘tgan`;
  if (days === 0) return 'Bugun tugaydi';
  return `${days} kun qoldi`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTimeUz(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function getHunterMinDays(hunter: HunterWithFiles): number {
  const dates: number[] = hunter.weapons.map((w) => daysUntil(w.expiryDate));
  if (hunter.medicalCertExpiry) {
    dates.push(daysUntil(hunter.medicalCertExpiry));
  }
  return dates.length ? Math.min(...dates) : 9999;
}

export function exportCsvUtf8(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes(';')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))];
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
