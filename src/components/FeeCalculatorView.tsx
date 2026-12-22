import React, { useMemo, useState } from 'react';
import { Calculator, Plus, Trash2, Printer, FolderCheck, CheckCircle2, Settings } from 'lucide-react';
import {
  FEE_SCHEDULE,
  FEE_SECTIONS,
  calculateFeeAmount,
  formatNumberSpaced,
  formatSom,
  getFeeModeLabel,
  type FeeActionMode,
  type FeeItem,
} from '../data/bhmFees';
import type { HunterWithFiles, RegistrySettings } from '../types';
import { buildFeeCalculationHtml } from '../utils/officialDocHtml';

interface FeeCalculatorViewProps {
  settings: RegistrySettings;
  hunters: HunterWithFiles[];
  token: string;
  onGoToSettings: () => void;
  onHunterUpdated: (updated: HunterWithFiles) => void;
}

interface CartLine {
  uid: string;
  fee: FeeItem;
  mode: FeeActionMode;
  quantity: number;
}

export const FeeCalculatorView: React.FC<FeeCalculatorViewProps> = ({
  settings,
  hunters,
  token,
  onGoToSettings,
  onHunterUpdated,
}) => {
  const bhm = settings.bhmAmount || 440000;
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'I' | 'II' | 'III' | 'IV'>('I');
  const [search, setSearch] = useState('');
  const [selectedMode, setSelectedMode] = useState<FeeActionMode>('new');
  const [targetHunterId, setTargetHunterId] = useState(hunters[0]?.id || '');

  // Pre-seed typical pair: Ariza (1.b = 40%) + Ruxsatnoma (4 = 100%)
  const [cart, setCart] = useState<CartLine[]>([
    {
      uid: 'init_1',
      fee: FEE_SCHEDULE.find((f) => f.id === '1_b')!,
      mode: 'new',
      quantity: 1,
    },
    {
      uid: 'init_2',
      fee: FEE_SCHEDULE.find((f) => f.id === '4')!,
      mode: 'new',
      quantity: 1,
    },
  ]);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const filteredFees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FEE_SCHEDULE.filter((item) => {
      if (sectionFilter !== 'ALL' && item.section !== sectionFilter) return false;
      if (q && !`${item.code} ${item.title} ${item.note || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [sectionFilter, search]);

  const totalAmount = useMemo(
    () =>
      cart.reduce(
        (sum, line) => sum + calculateFeeAmount(bhm, line.fee.percentOfBhm, line.mode, line.quantity),
        0
      ),
    [cart, bhm]
  );

  const addToCart = (fee: FeeItem) => {
    setSavedMsg('');
    setCart((prev) => [
      ...prev,
      {
        uid: `line_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fee,
        mode: selectedMode,
        quantity: 1,
      },
    ]);
  };

  const updateCartLine = (uid: string, patch: Partial<Pick<CartLine, 'mode' | 'quantity'>>) => {
    setSavedMsg('');
    setCart((prev) => prev.map((l) => (l.uid === uid ? { ...l, ...patch } : l)));
  };

  const removeCartLine = (uid: string) => {
    setSavedMsg('');
    setCart((prev) => prev.filter((l) => l.uid !== uid));
  };

  const handleSaveCalculation = async () => {
    if (cart.length === 0) return;
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      const hunter = hunters.find((h) => h.id === targetHunterId);
      const html = buildFeeCalculationHtml({
        settings,
        hunterName: hunter?.fullName || 'Fuqaro (umumiy hisob)',
        hunterPinfl: hunter?.pinfl,
        bhmAmount: bhm,
        lines: cart.map((l) => ({
          code: l.fee.code,
          title: l.fee.title,
          percentOfBhm: l.fee.percentOfBhm,
          modeLabel: getFeeModeLabel(l.mode),
          quantity: l.quantity,
          amount: calculateFeeAmount(bhm, l.fee.percentOfBhm, l.mode, l.quantity),
        })),
        totalAmount,
        date: new Date().toISOString().slice(0, 10),
      });

      const res = await fetch('/api/documents/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          hunterId: targetHunterId || '',
          docPrefix: 'Tolov_hisobi_BHM',
          docTitle: `Davlat yig‘imlari hisob-kitobi (${formatSom(totalAmount)})`,
          html,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Saqlashda xatolik');
      if (data.hunter) {
        onHunterUpdated(data.hunter);
      }
      setSavedMsg(`Hisob-kitob saqlandi: ${data.fileName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top BHM Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800 shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Joriy BHM (Bazaviy hisoblash miqdori)</div>
            <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {formatSom(bhm)}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Barcha yig‘imlar shu BHM asosida avtomatik hisoblanadi. Qayta rasmiylashtirish va dublikat uchun — 50%.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToSettings}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Settings className="w-4 h-4" />
          BHM miqdorini o‘zgartirish
        </button>
      </div>

      {/* Selected Calculation Cart / Receipt */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 print-only-sheet">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              To‘lov hisob-kitobi varaqasi ({cart.length} ta band)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              BHM: <span className="font-mono tabular-nums">{formatSom(bhm)}</span> · Sana:{' '}
              <span className="font-mono tabular-nums">{new Date().toISOString().slice(0, 10)}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <select
              value={targetHunterId}
              onChange={(e) => setTargetHunterId(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
            >
              <option value="">Umumiy arxivga saqlash</option>
              {hunters.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.fullName}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving || cart.length === 0}
              onClick={handleSaveCalculation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              <FolderCheck className="w-4 h-4" />
              {saving ? 'Saqlanmoqda...' : 'Papkaga saqlash (.doc)'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Chop etish
            </button>
          </div>
        </div>

        {savedMsg && (
          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2 flex items-center gap-2 no-print">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-mono">{savedMsg}</span>
          </div>
        )}
        {error && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2 no-print">
            {error}
          </div>
        )}

        {cart.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
            Quyidagi rasmiy jadvaldan kerakli yig‘im turini «Qo‘shish» tugmasi orqali tanlang.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">Band</th>
                  <th className="py-2.5 px-3">Ruxsatnoma / xizmat nomi</th>
                  <th className="py-2.5 px-3">Turi</th>
                  <th className="py-2.5 px-3 text-right">BHM %</th>
                  <th className="py-2.5 px-3 text-center">Soni</th>
                  <th className="py-2.5 px-3 text-right">Summa (so‘m)</th>
                  <th className="py-2.5 px-2 text-right no-print" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {cart.map((line) => {
                  const rowSum = calculateFeeAmount(
                    bhm,
                    line.fee.percentOfBhm,
                    line.mode,
                    line.quantity
                  );
                  const effPct =
                    line.mode === 'reissue_or_duplicate'
                      ? line.fee.percentOfBhm / 2
                      : line.fee.percentOfBhm;
                  return (
                    <tr key={line.uid}>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {line.fee.code}
                      </td>
                      <td className="py-2.5 px-3 text-slate-900">{line.fee.title}</td>
                      <td className="py-2.5 px-3">
                        <select
                          value={line.mode}
                          onChange={(e) =>
                            updateCartLine(line.uid, { mode: e.target.value as FeeActionMode })
                          }
                          className="px-2 py-1 border border-slate-300 rounded text-xs bg-white no-print"
                        >
                          <option value="new">Yangi (100%)</option>
                          <option value="extend">Uzaytirish (100%)</option>
                          <option value="reissue_or_duplicate">Qayta / Dublikat (50%)</option>
                        </select>
                        <span className="hidden print:inline">{getFeeModeLabel(line.mode)}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {effPct}%
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={line.quantity}
                          onChange={(e) =>
                            updateCartLine(line.uid, {
                              quantity: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-16 px-2 py-1 border border-slate-300 rounded text-xs font-mono tabular-nums text-center no-print"
                        />
                        <span className="hidden print:inline font-mono">{line.quantity}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatNumberSpaced(rowSum)}
                      </td>
                      <td className="py-2.5 px-2 text-right no-print">
                        <button
                          type="button"
                          onClick={() => removeCartLine(line.uid)}
                          aria-label="Olib tashlash"
                          className="p-1 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-50 font-semibold">
                  <td colSpan={5} className="py-3 px-3 text-right text-slate-800 text-sm">
                    Jami to‘lov summasi:
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-base text-teal-800 whitespace-nowrap">
                    {formatSom(totalAmount)}
                  </td>
                  <td className="no-print" />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full Official Tariff Reference Table */}
      <div className="space-y-3 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setSectionFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                sectionFilter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Barchasi ({FEE_SCHEDULE.length})
            </button>
            {FEE_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSectionFilter(sec.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  sectionFilter === sec.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {sec.id}-bo‘lim
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedMode}
              onChange={(e) => setSelectedMode(e.target.value as FeeActionMode)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
            >
              <option value="new">Yangi berish (100%)</option>
              <option value="extend">Muddat uzaytirish (100%)</option>
              <option value="reissue_or_duplicate">Qayta rasmiylashtirish / Dublikat (50%)</option>
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Band yoki qurol turi bo‘yicha qidirish..."
              className="w-64 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4">T/r</th>
                  <th className="py-3 px-4">Ruxsatnoma nomi</th>
                  <th className="py-3 px-4 text-right">BHM foizi</th>
                  <th className="py-3 px-4 text-right">To‘liq (100%)</th>
                  <th className="py-3 px-4 text-right">Qayta / Dublikat (50%)</th>
                  <th className="py-3 px-4 text-right">Hisobga qo‘shish</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredFees.map((item) => {
                  const fullSum = calculateFeeAmount(bhm, item.percentOfBhm, 'new', 1);
                  const halfSum = calculateFeeAmount(
                    bhm,
                    item.percentOfBhm,
                    'reissue_or_duplicate',
                    1
                  );
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {item.code}
                      </td>
                      <td className="py-2.5 px-4 text-slate-900">
                        <div>{item.title}</div>
                        {item.note && (
                          <div className="text-[11px] text-amber-700 mt-0.5">{item.note}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {item.percentOfBhm}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatNumberSpaced(fullSum)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatNumberSpaced(halfSum)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => addToCart(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Qo‘shish
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 space-y-1">
            <div>
              1) Ruxsatnomaning amal qilish muddatini uzaytirish uni berish uchun nazarda tutilgan tartibda (100%) amalga oshiriladi.
            </div>
            <div>
              2) Ruxsatnoma qayta rasmiylashtirilganligi va uning dublikati berilganligi uchun asosiy summaning yarmi (50%) miqdorida yig‘im undiriladi.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
