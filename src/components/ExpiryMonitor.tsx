import React, { useMemo, useState } from 'react';
import { Download, FilePlus2, AlertTriangle, Clock } from 'lucide-react';
import type { HunterWithFiles } from '../types';
import { daysUntil, exportCsvUtf8, formatRemainingLabel, getExpirySeverity } from '../utils/dates';

interface ExpiryMonitorProps {
  hunters: HunterWithFiles[];
  noticeDays: number;
  onGenerateRenewal: (hunterId: string, weaponId?: string) => void;
  onSelectHunter: (hunter: HunterWithFiles) => void;
}

type ExpiryFilter = 'all_90' | 'expired' | '30' | '60' | 'medical';

interface ExpiryRow {
  rowKey: string;
  hunter: HunterWithFiles;
  weaponId?: string;
  subjectLabel: string;
  documentNumber: string;
  expiryDate: string;
  daysLeft: number;
  kind: 'weapon' | 'medical';
}

export const ExpiryMonitor: React.FC<ExpiryMonitorProps> = ({
  hunters,
  noticeDays,
  onGenerateRenewal,
  onSelectHunter,
}) => {
  const [filter, setFilter] = useState<ExpiryFilter>('all_90');
  const [search, setSearch] = useState('');

  const allRows = useMemo(() => {
    const rows: ExpiryRow[] = [];
    for (const h of hunters) {
      for (const w of h.weapons) {
        rows.push({
          rowKey: `${h.id}_${w.id}`,
          hunter: h,
          weaponId: w.id,
          subjectLabel: `${w.model} (${w.caliber})`,
          documentNumber: `${w.permitSeries} № ${w.permitNumber}`,
          expiryDate: w.expiryDate,
          daysLeft: daysUntil(w.expiryDate),
          kind: 'weapon',
        });
      }
      if (h.medicalCertExpiry) {
        rows.push({
          rowKey: `${h.id}_med`,
          hunter: h,
          subjectLabel: '086/u tibbiy ko‘rik',
          documentNumber: h.medicalCertNumber || '—',
          expiryDate: h.medicalCertExpiry,
          daysLeft: daysUntil(h.medicalCertExpiry),
          kind: 'medical',
        });
      }
    }
    return rows.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [hunters]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (filter === 'expired' && r.daysLeft >= 0) return false;
      if (filter === '30' && (r.daysLeft < 0 || r.daysLeft > 30)) return false;
      if (filter === '60' && (r.daysLeft < 0 || r.daysLeft > 60)) return false;
      if (filter === 'all_90' && r.daysLeft > 90) return false;
      if (filter === 'medical' && r.kind !== 'medical') return false;

      if (q) {
        const hay = `${r.hunter.fullName} ${r.hunter.pinfl} ${r.subjectLabel} ${r.documentNumber} ${r.hunter.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRows, filter, search]);

  const counts = useMemo(() => {
    return {
      expired: allRows.filter((r) => r.daysLeft < 0).length,
      within30: allRows.filter((r) => r.daysLeft >= 0 && r.daysLeft <= 30).length,
      within60: allRows.filter((r) => r.daysLeft >= 0 && r.daysLeft <= 60).length,
      within90: allRows.filter((r) => r.daysLeft <= 90).length,
    };
  }, [allRows]);

  const handleExportCsv = () => {
    const headers = [
      'Ovchi F.I.Sh',
      'JSHSHIR',
      'Telefon',
      'Tuman',
      'Hujjat / Qurol',
      'Ruxsatnoma №',
      'Tugash sanasi',
      'Holat',
    ];
    const rows = filteredRows.map((r) => [
      r.hunter.fullName,
      r.hunter.pinfl,
      r.hunter.phone,
      `${r.hunter.region}, ${r.hunter.district}`,
      r.subjectLabel,
      r.documentNumber,
      r.expiryDate,
      formatRemainingLabel(r.daysLeft),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    exportCsvUtf8(`Ruxsatnoma_muddatlari_${today}.csv`, headers, rows);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Ruxsatnoma va tibbiy ko‘rik muddatlari nazorati
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Muddati o‘tgan ({counts.expired} ta) · 30 kun ichida ({counts.within30} ta) · 60 kun ichida ({counts.within60} ta)
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredRows.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Ro‘yxatni Excel (CSV) yuklash
        </button>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {[
            { id: 'all_90', label: `90 kun ichida (${counts.within90})` },
            { id: 'expired', label: `Muddati o‘tgan (${counts.expired})` },
            { id: '30', label: `30 kun ichida (${counts.within30})` },
            { id: '60', label: `60 kun ichida (${counts.within60})` },
            { id: 'medical', label: 'Tibbiy ko‘riklar' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as ExpiryFilter)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ovchi F.I.Sh, JSHSHIR yoki qurol bo‘yicha qidirish..."
          className="w-full lg:w-80 px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-12 text-center">
            <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <div className="text-sm font-medium text-slate-800">
              Ushbu filtr bo‘yicha muddati yaqinlashgan yozuvlar yo‘q
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Barcha tanlangan ruxsatnomalar muddati me’yorda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Ovchi</th>
                  <th className="py-3 px-4">Telefon va hudud</th>
                  <th className="py-3 px-4">Qurol / Hujjat</th>
                  <th className="py-3 px-4">Ruxsatnoma №</th>
                  <th className="py-3 px-4">Tugash sanasi</th>
                  <th className="py-3 px-4">Qolgan muddat</th>
                  <th className="py-3 px-4 text-right">Harakat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRows.map((row) => {
                  const sev = getExpirySeverity(row.daysLeft, noticeDays);
                  return (
                    <tr key={row.rowKey} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectHunter(row.hunter)}
                          className="font-medium text-slate-900 hover:text-teal-700 text-left"
                        >
                          {row.hunter.fullName}
                        </button>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {row.hunter.pinfl}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs text-slate-900 tabular-nums">{row.hunter.phone}</div>
                        <div className="text-xs text-slate-500">{row.hunter.district}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-800">{row.subjectLabel}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {row.documentNumber}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-900 tabular-nums">
                        {row.expiryDate}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
                            sev === 'expired'
                              ? 'text-red-700'
                              : sev === 'urgent'
                                ? 'text-amber-700'
                                : sev === 'upcoming'
                                  ? 'text-amber-600'
                                  : 'text-emerald-700'
                          }`}
                        >
                          {sev === 'expired' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                          {formatRemainingLabel(row.daysLeft)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onGenerateRenewal(row.hunter.id, row.weaponId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <FilePlus2 className="w-3.5 h-3.5" />
                          Uzaytirish arizasi
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
