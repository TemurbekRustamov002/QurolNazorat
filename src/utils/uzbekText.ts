const UZ_ONES = [
  'nol',
  'bir',
  'ikki',
  'uch',
  'to‘rt',
  'besh',
  'olti',
  'yetti',
  'sakkiz',
  'to‘qqiz',
];

const UZ_TENS = [
  '',
  'o‘n',
  'yigirma',
  'o‘ttiz',
  'qirq',
  'ellik',
  'oltmish',
  'yetmish',
  'sakson',
  'to‘qson',
];

export function numberToUzbekWords(num: number): string {
  const n = Math.max(0, Math.floor(num));
  if (n < 10) return UZ_ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o === 0 ? UZ_TENS[t] : `${UZ_TENS[t]} ${UZ_ONES[o]}`;
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const rest = n % 100;
    const hWord = h === 1 ? 'yuz' : `${UZ_ONES[h]} yuz`;
    return rest === 0 ? hWord : `${hWord} ${numberToUzbekWords(rest)}`;
  }
  return String(n);
}

export const UZ_MONTHS_LATIN = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
];

export function formatUzbekDatePhrase(dateStr: string): string {
  if (!dateStr) return '«___» __________ ____ yil';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  const monthName = UZ_MONTHS_LATIN[m - 1] || '';
  return `${y}-yil ${d}-${monthName}`;
}

export function formatUzbekDateQuoted(dateStr: string): string {
  if (!dateStr) return '202__ yil «___» __________';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  const dd = String(d).padStart(2, '0');
  return `${y} yil «${dd}» ${UZ_MONTHS_LATIN[m - 1] || ''}`;
}

export interface TenureResult {
  years: number;
  months: number;
  days: number;
  formattedText: string;
}

export function calculateTenureUz(startDateStr: string, endDateStr?: string): TenureResult {
  if (!startDateStr) {
    return {
      years: 0,
      months: 0,
      days: 0,
      formattedText: '0 (nol) yilu 0 (nol) oy 0 (nol) kun',
    };
  }
  const start = new Date(`${startDateStr}T00:00:00`);
  const end = endDateStr ? new Date(`${endDateStr}T00:00:00`) : new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return {
      years: 0,
      months: 0,
      days: 0,
      formattedText: '0 (nol) yilu 0 (nol) oy 0 (nol) kun',
    };
  }

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(end.getFullYear(), end.getMonth(), 0);
    days += prevMonthEnd.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const formattedText = `${years} (${numberToUzbekWords(years)}) yilu ${months} (${numberToUzbekWords(months)}) oy ${days} (${numberToUzbekWords(days)}) kun`;
  return { years, months, days, formattedText };
}

export function getShortInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  const surname = parts[0];
  const initials = parts
    .slice(1, 3)
    .map((p) => (p[0] ? `${p[0].toUpperCase()}.` : ''))
    .join('');
  return `${initials}${surname}`;
}

export function splitFullName(fullName: string): {
  surname: string;
  firstName: string;
  patronymic: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return {
    surname: parts[0] || '',
    firstName: parts[1] || '',
    patronymic: parts.slice(2).join(' ') || '',
  };
}
