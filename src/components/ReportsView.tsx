import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  FolderCheck,
  Printer,
  Search,
  CheckCircle2,
  Users,
  Crosshair,
  AlertTriangle,
} from 'lucide-react';
import type { HunterWithFiles, RegistrySettings, WeaponType } from '../types';
import {
  daysUntil,
  exportCsvUtf8,
  formatRemainingLabel,
  getExpirySeverity,
  getHunterMinDays,
} from '../utils/dates';
import { formatUzbekDateQuoted } from '../utils/uzbekText';
import {
  buildGeneralReportHtml,
  type GeneralReportHunterRow,
  type GeneralReportWeaponRow,
} from '../utils/officialDocHtml';

interface ReportsViewProps {
  hunters: HunterWithFiles[];
  settings: RegistrySettings;
  token: string;
  noticeDays: number;
  onSelectHunter: (hunter: HunterWithFiles) => void;
}

type ReportMode = 'hunters' | 'weapons';
type StatusFilter = 'all' | 'active' | 'upcoming' | 'expired';

const WEAPON_TYPES: WeaponType[] = [
  'Silliq stvolli',
  'O‘yiq stvolli',
  'Kombinatsiyalangan',
  'Pnevmatik',
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  hunters,
  settings,
  token,
  noticeDays,
  onSelectHunter,
}) => {
  const today = new Date().toISOString().slice(0, 10);

  const [mode, setMode] = useState<ReportMode>('hunters');
  const [regionFilter, setRegionFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | WeaponType>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const districtOptions = useMemo(() => {
    const set = new Set<string>();
    for (const h of hunters) {
      const label = [h.region, h.district].filter(Boolean).join(', ');
      if (label) set.add(label);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [hunters]);

  const matchesStatus = (days: number): boolean => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'expired') return days < 0;
    if (statusFilter === 'upcoming') return days >= 0 && days <= noticeDays;
    return days > noticeDays;
  };

  const filteredHunters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hunters.filter((h) => {
      const loc = [h.region, h.district].filter(Boolean).join(', ');
      if (regionFilter !== 'all' && loc !== regionFilter) return false;
      if (typeFilter !== 'all' && !h.weapons.some((w) => w.type === typeFilter)) return false;
      if (!matchesStatus(getHunterMinDays(h))) return false;
      if (q) {
        const weaponsHay = h.weapons
          .map((w) => `${w.type} ${w.model} ${w.caliber} ${w.serialNumber} ${w.permitSeries} ${w.permitNumber}`)
          .join(' ');
        const hay = `${h.fullName} ${h.pinfl} ${h.passportSeriesNumber} ${h.phone} ${loc} ${h.address} ${h.hunterCardNumber} ${weaponsHay}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hunters, regionFilter, typeFilter, statusFilter, search, noticeDays]);

  const filteredWeaponEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: Array<{ hunter: HunterWithFiles; weapon: HunterWithFiles['weapons'][number]; daysLeft: number }> = [];
    for (const h of hunters) {
      const loc = [h.region, h.district].filter(Boolean).join(', ');
      if (regionFilter !== 'all' && loc !== regionFilter) continue;
      for (const w of h.weapons) {
        if (typeFilter !== 'all' && w.type !== typeFilter) continue;
        const dLeft = daysUntil(w.expiryDate);
        if (!matchesStatus(dLeft)) continue;
        if (q) {
          const hay = `${h.fullName} ${h.pinfl} ${h.phone} ${loc} ${w.type} ${w.model} ${w.caliber} ${w.serialNumber} ${w.permitSeries} ${w.permitNumber}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({ hunter: h, weapon: w, daysLeft: dLeft });
      }
    }
    return list.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [hunters, regionFilter, typeFilter, statusFilter, search, noticeDays]);

  const summaryStats = useMemo(() => {
    const activeHunters =
      mode === 'hunters'
        ? filteredHunters
        : Array.from(new Map(filteredWeaponEntries.map((e) => [e.hunter.id, e.hunter])).values());
    const weaponsCount =
      mode === 'weapons'
        ? filteredWeaponEntries.length
        : filteredHunters.reduce((sum, h) => sum + h.weapons.length, 0);

    let expiredCount = 0;
    let upcomingCount = 0;
    const typeCounts = new Map<string, number>();
    for (const t of WEAPON_TYPES) typeCounts.set(t, 0);

    const districtCounts = new Map<string, { hunters: number; weapons: number }>();
    let safeIssuesCount = 0;

    for (const h of activeHunters) {
      if (h.safeInspectionStatus !== 'Talabga javob beradi') {
        safeIssuesCount += 1;
      }
      const loc = [h.region, h.district].filter(Boolean).join(', ') || 'Ko‘rsatilmagan';
      const entry = districtCounts.get(loc) || { hunters: 0, weapons: 0 };
      entry.hunters += 1;
      districtCounts.set(loc, entry);
    }

    const countedWeapons =
      mode === 'weapons'
        ? filteredWeaponEntries
        : filteredHunters.flatMap((h) =>
            h.weapons.map((w) => ({ hunter: h, weapon: w, daysLeft: daysUntil(w.expiryDate) }))
          );

    for (const item of countedWeapons) {
      if (item.daysLeft < 0) expiredCount += 1;
      else if (item.daysLeft <= noticeDays) upcomingCount += 1;
      typeCounts.set(item.weapon.type, (typeCounts.get(item.weapon.type) || 0) + 1);
      const loc = [item.hunter.region, item.hunter.district].filter(Boolean).join(', ') || 'Ko‘rsatilmagan';
      const entry = districtCounts.get(loc) || { hunters: 0, weapons: 0 };
      entry.weapons += 1;
      districtCounts.set(loc, entry);
    }

    const typeBreakdown = Array.from(typeCounts.entries()).map(([label, count]) => ({
      label,
      count,
      percent: weaponsCount > 0 ? Math.round((count / weaponsCount) * 100) : 0,
    }));

    const districtBreakdown = Array.from(districtCounts.entries())
      .map(([label, vals]) => ({ label, ...vals }))
      .sort((a, b) => b.weapons - a.weapons || b.hunters - a.hunters);

    return {
      huntersCount: activeHunters.length,
      weaponsCount,
      expiredCount,
      upcomingCount,
      safeIssuesCount,
      typeBreakdown,
      districtBreakdown,
    };
  }, [mode, filteredHunters, filteredWeaponEntries, noticeDays]);

  const filterSummaryText = useMemo(() => {
    const parts: string[] = [];
    parts.push(`Hudud: ${regionFilter === 'all' ? 'Barchasi' : regionFilter}`);
    parts.push(`Qurol turi: ${typeFilter === 'all' ? 'Barchasi' : typeFilter}`);
    const statusMap: Record<StatusFilter, string> = {
      all: 'Barchasi',
      active: 'Amalda',
      upcoming: `Muddati yaqin (${noticeDays} kun)`,
      expired: 'Muddati o‘tgan',
    };
    parts.push(`Holat: ${statusMap[statusFilter]}`);
    if (search.trim()) parts.push(`Qidiruv: «${search.trim()}»`);
    return parts.join(' · ');
  }, [regionFilter, typeFilter, statusFilter, search, noticeDays]);

  const buildCurrentReportHtml = () => {
    const hunterRows: GeneralReportHunterRow[] = filteredHunters.map((h, i) => ({
      index: i + 1,
      fullName: h.fullName,
      pinfl: h.pinfl,
      passport: h.passportSeriesNumber,
      phone: h.phone,
      location: [h.region, h.district, h.address].filter(Boolean).join(', '),
      hunterCard: h.hunterCardNumber || '—',
      medicalExpiry: h.medicalCertExpiry || '—',
      safeStatus: h.safeInspectionStatus,
      weaponsSummary: h.weapons.map((w) => `${w.model} (${w.caliber}, ${w.serialNumber})`).join('; '),
      weaponsCount: h.weapons.length,
      nearestStatus: formatRemainingLabel(getHunterMinDays(h)),
    }));

    const weaponRows: GeneralReportWeaponRow[] = filteredWeaponEntries.map((item, i) => ({
      index: i + 1,
      ownerName: item.hunter.fullName,
      pinfl: item.hunter.pinfl,
      phone: item.hunter.phone,
      location: [item.hunter.region, item.hunter.district].filter(Boolean).join(', '),
      type: item.weapon.type,
      model: item.weapon.model,
      caliber: item.weapon.caliber,
      serialNumber: item.weapon.serialNumber,
      manufactureYear: item.weapon.manufactureYear,
      permit: `${item.weapon.permitSeries} № ${item.weapon.permitNumber}`,
      issuedDate: item.weapon.issuedDate,
      expiryDate: item.weapon.expiryDate,
      statusLabel: formatRemainingLabel(item.daysLeft),
    }));

    return buildGeneralReportHtml({
      settings,
      reportDate: today,
      mode,
      filterSummary: filterSummaryText,
      stats: {
        huntersCount: summaryStats.huntersCount,
        weaponsCount: summaryStats.weaponsCount,
        expiredCount: summaryStats.expiredCount,
        upcomingCount: summaryStats.upcomingCount,
        safeIssuesCount: summaryStats.safeIssuesCount,
      },
      typeBreakdown: summaryStats.typeBreakdown.map((b) => ({ label: b.label, count: b.count })),
      hunterRows,
      weaponRows,
    });
  };

  const handleExportCsv = () => {
    if (mode === 'hunters') {
      const headers = [
        'T/r',
        'F.I.Sh',
        'JSHSHIR',
        'Pasport',
        'Tug‘ilgan sana',
        'Telefon',
        'Viloyat',
        'Tuman/Shahar',
        'Manzil',
        'Ovchilik guvohnomasi',
        'Tibbiy ko‘rik tugashi',
        'Seyf holati',
        'Qurollar soni',
        'Qurollar ro‘yxati',
        'Eng yaqin muddat',
      ];
      const rows = filteredHunters.map((h, i) => [
        i + 1,
        h.fullName,
        h.pinfl,
        h.passportSeriesNumber,
        h.birthDate,
        h.phone,
        h.region,
        h.district,
        h.address,
        h.hunterCardNumber,
        h.medicalCertExpiry,
        h.safeInspectionStatus,
        h.weapons.length,
        h.weapons.map((w) => `${w.model} (${w.caliber}, ${w.serialNumber}, ${w.permitSeries} ${w.permitNumber})`).join('; '),
        formatRemainingLabel(getHunterMinDays(h)),
      ]);
      exportCsvUtf8(`Ovchilar_umumiy_hisobot_${today}.csv`, headers, rows);
    } else {
      const headers = [
        'T/r',
        'Egasi (F.I.Sh)',
        'JSHSHIR',
        'Telefon',
        'Hudud',
        'Qurol turi',
        'Rusumi / modeli',
        'Kalibri',
        'Stvol soni',
        'Zavod raqami',
        'Ishlab chiqarilgan yili',
        'Ishlab chiqaruvchi davlat',
        'Ruxsatnoma seriya/raqami',
        'Berilgan sana',
        'Tugash sanasi',
        'Holati',
      ];
      const rows = filteredWeaponEntries.map((item, i) => [
        i + 1,
        item.hunter.fullName,
        item.hunter.pinfl,
        item.hunter.phone,
        [item.hunter.region, item.hunter.district].filter(Boolean).join(', '),
        item.weapon.type,
        item.weapon.model,
        item.weapon.caliber,
        item.weapon.barrelCount || '1-stvolli',
        item.weapon.serialNumber,
        item.weapon.manufactureYear,
        item.weapon.manufacturerCountry || '',
        `${item.weapon.permitSeries} № ${item.weapon.permitNumber}`,
        item.weapon.issuedDate,
        item.weapon.expiryDate,
        formatRemainingLabel(item.daysLeft),
      ]);
      exportCsvUtf8(`Qurollar_umumiy_hisobot_${today}.csv`, headers, rows);
    }
  };

  const handleDownloadWord = () => {
    const html = buildCurrentReportHtml();
    const fileName =
      mode === 'hunters'
        ? `Ovchilar_umumiy_hisobot_${today}.doc`
        : `Qurollar_umumiy_hisobot_${today}.doc`;
    const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveToArchive = async () => {
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      const html = buildCurrentReportHtml();
      const prefix = mode === 'hunters' ? 'Umumiy_hisobot_ovchilar' : 'Umumiy_hisobot_qurollar';
      const title =
        mode === 'hunters'
          ? 'Ovchilar bo‘yicha umumiy hisobot'
          : 'Qurollar bo‘yicha umumiy hisobot';
      const res = await fetch('/api/documents/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          docPrefix: prefix,
          docTitle: title,
          html,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Hisobotni saqlashda xatolik');
      setSaveMessage(`Umumiy arxivga saqlandi: umumiy_hujjatlar/${data.fileName}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setSaving(false);
    }
  };

  const rowCount = mode === 'hunters' ? filteredHunters.length : filteredWeaponEntries.length;

  return (
    <div className="space-y-5">
      {/* Print-only official header */}
      <div className="hidden print:block text-center mb-4">
        <div className="font-bold text-sm">{settings.ministryHeaderTop}</div>
        <div className="font-bold text-xs uppercase">
          {settings.regionOfficeName} — {settings.cityOfficeName}
        </div>
        <div className="font-bold text-base mt-2">
          Ovchilar va qurollar bo‘yicha umumiy hisobot ({mode === 'hunters' ? 'ovchilar kesimida' : 'qurollar kesimida'})
        </div>
        <div className="text-xs text-slate-600 mt-1">
          Sana: {formatUzbekDateQuoted(today)} · {filterSummaryText}
        </div>
      </div>

      {/* Header & Export Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Ovchilar va qurollar bo‘yicha umumiy hisobot
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Butun reyestrni ovchilar yoki qurollar kesimida ko‘rish, saralash hamda Excel (CSV), Word (.doc) va PDF shaklida yuklab olish.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={rowCount === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            Excel (CSV)
          </button>

          <button
            type="button"
            disabled={rowCount === 0}
            onClick={handleDownloadWord}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            Word (.doc)
          </button>

          <button
            type="button"
            disabled={rowCount === 0 || saving}
            onClick={handleSaveToArchive}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FolderCheck className="w-4 h-4 shrink-0" />
            {saving ? 'Saqlanmoqda...' : 'Arxivga saqlash'}
          </button>

          <button
            type="button"
            disabled={rowCount === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 shrink-0" />
            Chop etish
          </button>
        </div>
      </div>

      {saveMessage && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="font-mono break-all">{saveMessage}</span>
        </div>
      )}
      {saveError && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 no-print">
          {saveError}
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Ovchilar soni</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {summaryStats.huntersCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Bazadagi jami: {hunters.length} nafar
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Ro‘yxatdagi qurollar</span>
            <Crosshair className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {summaryStats.weaponsCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Filtrga mos barcha qurollar
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Muddati o‘tgan / yaqin</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2 mt-1 font-mono tabular-nums">
            <span className={`text-2xl font-semibold ${summaryStats.expiredCount > 0 ? 'text-red-700' : 'text-slate-900'}`}>
              {summaryStats.expiredCount}
            </span>
            <span className="text-xs text-slate-400">/</span>
            <span className={`text-xl font-semibold ${summaryStats.upcomingCount > 0 ? 'text-amber-700' : 'text-slate-600'}`}>
              {summaryStats.upcomingCount}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            O‘tgan / {noticeDays} kun ichida tugaydi
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Seyf nazorati talab etadi</div>
          <div
            className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
              summaryStats.safeIssuesCount > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {summaryStats.safeIssuesCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Kutilayotgan yoki kamchilik bor
          </div>
        </div>
      </div>

      {/* Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-xs font-semibold text-slate-700 mb-3">
            Qurol turlari bo‘yicha taqsimot
          </h3>
          <div className="space-y-2.5">
            {summaryStats.typeBreakdown.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700">{item.label}</span>
                  <span className="font-mono tabular-nums text-slate-900 font-medium">
                    {item.count} ta ({item.percent}%)
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-700 rounded-full transition-all"
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-xs font-semibold text-slate-700 mb-3">
            Hududlar kesimida ko‘rsatkichlar
          </h3>
          {summaryStats.districtBreakdown.length === 0 ? (
            <div className="text-xs text-slate-500 py-4 text-center">Ma’lumot yo‘q</div>
          ) : (
            <div className="max-h-44 overflow-y-auto divide-y divide-slate-100">
              {summaryStats.districtBreakdown.map((d) => (
                <div key={d.label} className="py-2 flex items-center justify-between text-xs gap-3">
                  <span className="text-slate-700 truncate">{d.label}</span>
                  <span className="font-mono tabular-nums text-slate-900 shrink-0">
                    {d.hunters} ovchi · {d.weapons} qurol
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filters & Mode Toggle */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setMode('hunters')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'hunters' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ovchilar kesimida ({filteredHunters.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('weapons')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'weapons' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Qurollar kesimida ({filteredWeaponEntries.length})
            </button>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="F.I.Sh, JSHSHIR, qurol yoki seriya..."
              className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
          >
            <option value="all">Hudud: Barchasi</option>
            {districtOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | WeaponType)}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
          >
            <option value="all">Qurol turi: Barchasi</option>
            {WEAPON_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
          >
            <option value="all">Muddat holati: Barchasi</option>
            <option value="active">Amalda (me’yorida)</option>
            <option value="upcoming">Muddati yaqin ({noticeDays} kun ichida)</option>
            <option value="expired">Muddati o‘tgan</option>
          </select>
        </div>
      </div>

      {/* Report Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {rowCount === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Tanlangan filtrlar bo‘yicha ma’lumot topilmadi.
          </div>
        ) : mode === 'hunters' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-3 text-center w-10">T/r</th>
                  <th className="py-3 px-3">F.I.Sh / JSHSHIR</th>
                  <th className="py-3 px-3">Telefon va hudud</th>
                  <th className="py-3 px-3">Ovchilik / Tibbiy</th>
                  <th className="py-3 px-3">Seyf holati</th>
                  <th className="py-3 px-3">Qurollar</th>
                  <th className="py-3 px-3">Muddat holati</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredHunters.map((h, i) => {
                  const minDays = getHunterMinDays(h);
                  const sev = getExpirySeverity(minDays, noticeDays);
                  return (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 text-center font-mono text-slate-500">{i + 1}</td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onSelectHunter(h)}
                          className="font-semibold text-slate-900 hover:text-teal-700 text-left"
                        >
                          {h.fullName}
                        </button>
                        <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {h.pinfl} · {h.passportSeriesNumber}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-900 tabular-nums">{h.phone}</div>
                        <div className="text-[11px] text-slate-500">
                          {[h.region, h.district].filter(Boolean).join(', ')}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] tabular-nums">
                        <div className="text-slate-800">{h.hunterCardNumber || '—'}</div>
                        <div className="text-slate-500">086/u: {h.medicalCertExpiry || '—'}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{h.safeInspectionStatus}</td>
                      <td className="py-3 px-3">
                        <div className="space-y-0.5">
                          {h.weapons.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            h.weapons.map((w) => (
                              <div key={w.id} className="text-[11px] text-slate-800">
                                <span className="font-medium">{w.model}</span>{' '}
                                <span className="text-slate-500 font-mono">
                                  ({w.caliber} · {w.serialNumber})
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-semibold tabular-nums ${
                            sev === 'expired'
                              ? 'text-red-700'
                              : sev === 'urgent'
                                ? 'text-amber-700'
                                : sev === 'upcoming'
                                  ? 'text-amber-600'
                                  : 'text-emerald-700'
                          }`}
                        >
                          {formatRemainingLabel(minDays)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-3 text-center w-10">T/r</th>
                  <th className="py-3 px-3">Egasi (F.I.Sh)</th>
                  <th className="py-3 px-3">Qurol turi va rusumi</th>
                  <th className="py-3 px-3">Kalibr / Zavod №</th>
                  <th className="py-3 px-3">Ruxsatnoma</th>
                  <th className="py-3 px-3">Berilgan / Tugaydi</th>
                  <th className="py-3 px-3">Holati</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredWeaponEntries.map((item, i) => {
                  const sev = getExpirySeverity(item.daysLeft, noticeDays);
                  return (
                    <tr key={`${item.hunter.id}_${item.weapon.id}`} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 text-center font-mono text-slate-500">{i + 1}</td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onSelectHunter(item.hunter)}
                          className="font-semibold text-slate-900 hover:text-teal-700 text-left"
                        >
                          {item.hunter.fullName}
                        </button>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {item.hunter.phone} · {item.hunter.district || item.hunter.region}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-900">{item.weapon.model}</div>
                        <div className="text-[11px] text-slate-500">{item.weapon.type}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] tabular-nums">
                        <div className="text-slate-800">{item.weapon.caliber}</div>
                        <div className="text-slate-500">
                          {item.weapon.serialNumber} ({item.weapon.manufactureYear || '—'})
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-800 tabular-nums">
                        {item.weapon.permitSeries} № {item.weapon.permitNumber}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] tabular-nums">
                        <div className="text-slate-600">{item.weapon.issuedDate}</div>
                        <div className="text-slate-900 font-medium">{item.weapon.expiryDate}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-semibold tabular-nums ${
                            sev === 'expired'
                              ? 'text-red-700'
                              : sev === 'urgent'
                                ? 'text-amber-700'
                                : sev === 'upcoming'
                                  ? 'text-amber-600'
                                  : 'text-emerald-700'
                          }`}
                        >
                          {formatRemainingLabel(item.daysLeft)}
                        </span>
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
