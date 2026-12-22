import React, { useEffect, useState } from 'react';
import { ShieldCheck, Download, KeyRound, HardDrive, MonitorDown, CheckCircle2 } from 'lucide-react';
import type { AuditLogEntry, RegistrySettings, VaultStatusResponse } from '../types';
import { formatDateTimeUz } from '../utils/dates';

interface SecurityVaultViewProps {
  token: string;
  vaultStatus: VaultStatusResponse | null;
  onSettingsUpdated: (next: RegistrySettings) => void;
}

export const SecurityVaultView: React.FC<SecurityVaultViewProps> = ({
  token,
  vaultStatus,
  onSettingsUpdated,
}) => {
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [departmentName, setDepartmentName] = useState(
    vaultStatus?.settings.departmentName || 'Nazorat-litsenziyalash bo‘limi'
  );
  const [authorityTitle, setAuthorityTitle] = useState(
    vaultStatus?.settings.authorityTitle || ''
  );
  const [authorityHeadName, setAuthorityHeadName] = useState(
    vaultStatus?.settings.authorityHeadName || ''
  );
  const [vaultNoticeDays, setVaultNoticeDays] = useState(
    vaultStatus?.settings.vaultNoticeDays || 30
  );
  const [bhmAmount, setBhmAmount] = useState(
    vaultStatus?.settings.bhmAmount || 440000
  );
  const [ministryHeaderTop, setMinistryHeaderTop] = useState(
    vaultStatus?.settings.ministryHeaderTop || ''
  );
  const [regionOfficeName, setRegionOfficeName] = useState(
    vaultStatus?.settings.regionOfficeName || ''
  );
  const [cityOfficeName, setCityOfficeName] = useState(
    vaultStatus?.settings.cityOfficeName || ''
  );
  const [officeAddress, setOfficeAddress] = useState(
    vaultStatus?.settings.officeAddress || ''
  );
  const [cityName, setCityName] = useState(vaultStatus?.settings.cityName || '');
  const [chiefRank, setChiefRank] = useState(vaultStatus?.settings.chiefRank || '');
  const [chiefName, setChiefName] = useState(vaultStatus?.settings.chiefName || '');
  const [regionLicensingTitle, setRegionLicensingTitle] = useState(
    vaultStatus?.settings.regionLicensingTitle || ''
  );
  const [regionLicensingHead, setRegionLicensingHead] = useState(
    vaultStatus?.settings.regionLicensingHead || ''
  );
  const [ministryTitle, setMinistryTitle] = useState(
    vaultStatus?.settings.ministryTitle || ''
  );
  const [ministryHead, setMinistryHead] = useState(
    vaultStatus?.settings.ministryHead || ''
  );
  const [inspectorRankTitle, setInspectorRankTitle] = useState(
    vaultStatus?.settings.inspectorRankTitle || ''
  );
  const [inspectorPhone, setInspectorPhone] = useState(
    vaultStatus?.settings.inspectorPhone || ''
  );
  const [expertOfficeName, setExpertOfficeName] = useState(
    vaultStatus?.settings.expertOfficeName || ''
  );
  const [expertName, setExpertName] = useState(
    vaultStatus?.settings.expertName || ''
  );

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/audit', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setAuditLogs(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [token]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await fetch('/api/vault/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          departmentName,
          authorityTitle,
          authorityHeadName,
          vaultNoticeDays: Number(vaultNoticeDays),
          bhmAmount: Number(bhmAmount),
          ministryHeaderTop,
          regionOfficeName,
          cityOfficeName,
          officeAddress,
          cityName,
          chiefRank,
          chiefName,
          regionLicensingTitle,
          regionLicensingHead,
          ministryTitle,
          ministryHead,
          inspectorRankTitle,
          inspectorPhone,
          expertOfficeName,
          expertName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Saqlashda xatolik');
      onSettingsUpdated(data);
      setMessage('BHM miqdori va rasmiy blanka sozlamalari mahalliy bazaga saqlandi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await fetch('/api/auth/change-passcode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPasscode, newPasscode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Parolni o‘zgartirib bo‘lmadi');
      setCurrentPasscode('');
      setNewPasscode('');
      setMessage('Mahalliy kirish paroli muvaffaqiyatli yangilandi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleDownloadBackup = async () => {
    setError('');
    try {
      const res = await fetch('/api/vault/backup', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Zaxira nusxa olishda xatolik');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `QurolNazorat_Zaxira_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setMessage('To‘liq arxiv (baza + barcha ovchi papkalari) yuklab olindi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  return (
    <div className="space-y-6">
      {/* Offline Privacy Guarantee */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Mahalliy maxfiylik va tarmoq izolyatsiyasi faol
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                Tizim tashqi internet serverlariga hech qanday so‘rov yubormaydi (<code className="font-mono">connect-src 'self'</code>).
                Barcha ovchilar bazasi, shaxsiy papkalar va shakllantirilgan arizalar faqat ushbu kompyuter xotirasida saqlanadi.
              </p>
              {vaultStatus && (
                <div className="mt-2.5 text-xs text-slate-500 font-mono flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <HardDrive className="w-3.5 h-3.5" />
                    Ombor: {vaultStatus.vaultRoot}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{vaultStatus.totalFolders} ta shaxsiy papka</span>
                  <span aria-hidden="true">·</span>
                  <span>{vaultStatus.totalFiles} ta fayl</span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            To‘liq zaxira nusxa (USB uchun)
          </button>
        </div>
      </div>

      {message && (
        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Authority, BHM & Letterhead Settings */}
        <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            BHM, bo‘lim va rasmiy blanka sozlamalari
          </h3>

          <div className="p-3.5 bg-teal-50/70 border border-teal-200 rounded-lg space-y-1.5">
            <label className="block text-xs font-semibold text-teal-900">
              BHM — Bazaviy hisoblash miqdori (so‘m)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={10000}
                step={1000}
                value={bhmAmount}
                onChange={(e) => setBhmAmount(Number(e.target.value))}
                className="w-48 px-3 py-2 border border-teal-300 bg-white rounded-lg text-sm font-mono font-semibold tabular-nums focus:outline-none focus:border-teal-700"
              />
              <span className="text-[11px] text-teal-800 leading-snug">
                O‘zgartirilganda barcha davlat yig‘imlari avtomatik qayta hisoblanadi.
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Bo‘lim nomi</label>
              <input
                type="text"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ariza rahbari lavozimi</label>
              <input
                type="text"
                value={authorityTitle}
                onChange={(e) => setAuthorityTitle(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rahbar F.I.Sh</label>
              <input
                type="text"
                value={authorityHeadName}
                onChange={(e) => setAuthorityHeadName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Oldindan ogohlantirish (kun)</label>
              <input
                type="number"
                min={7}
                max={180}
                value={vaultNoticeDays}
                onChange={(e) => setVaultNoticeDays(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono tabular-nums focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Shahar / tuman nomi</label>
              <input
                type="text"
                value={cityName}
                onChange={(e) => setCityName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              Rasmiy blanka va rahbarlar rekvizitlari (Ma’lumotnoma, Qaror, ROX)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-600 mb-1">Vazirlik sarlavhasi</label>
                <input
                  type="text"
                  value={ministryHeaderTop}
                  onChange={(e) => setMinistryHeaderTop(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Viloyat IIB nomi</label>
                <input
                  type="text"
                  value={regionOfficeName}
                  onChange={(e) => setRegionOfficeName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Shahar / tuman IIB nomi</label>
                <input
                  type="text"
                  value={cityOfficeName}
                  onChange={(e) => setCityOfficeName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-600 mb-1">Bo‘lim manzili</label>
                <input
                  type="text"
                  value={officeAddress}
                  onChange={(e) => setOfficeAddress(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Boshliq unvoni</label>
                <input
                  type="text"
                  value={chiefRank}
                  onChange={(e) => setChiefRank(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Boshliq F.I.Sh</label>
                <input
                  type="text"
                  value={chiefName}
                  onChange={(e) => setChiefName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Viloyat JTSB lavozimi</label>
                <input
                  type="text"
                  value={regionLicensingTitle}
                  onChange={(e) => setRegionLicensingTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Viloyat JTSB rahbari</label>
                <input
                  type="text"
                  value={regionLicensingHead}
                  onChange={(e) => setRegionLicensingHead(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">IIV JXD lavozimi</label>
                <input
                  type="text"
                  value={ministryTitle}
                  onChange={(e) => setMinistryTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">IIV JXD rahbari</label>
                <input
                  type="text"
                  value={ministryHead}
                  onChange={(e) => setMinistryHead(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Ijrochi / inspektor F.I.Sh</label>
                <input
                  type="text"
                  value={inspectorRankTitle}
                  onChange={(e) => setInspectorRankTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Inspektor telefoni</label>
                <input
                  type="text"
                  value={inspectorPhone}
                  onChange={(e) => setInspectorPhone(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Ekspertiza bo‘limi (EKG/EKM)</label>
                <input
                  type="text"
                  value={expertOfficeName}
                  onChange={(e) => setExpertOfficeName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Ekspert F.I.Sh</label>
                <input
                  type="text"
                  value={expertName}
                  onChange={(e) => setExpertName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Sozlamalarni saqlash
          </button>
        </form>

        {/* Passcode Change & .exe Instructions */}
        <div className="space-y-6">
          <form onSubmit={handleChangePasscode} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-slate-600" />
              Kirish parolini yangilash
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Joriy parol</label>
                <input
                  type="password"
                  value={currentPasscode}
                  onChange={(e) => setCurrentPasscode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Yangi parol</label>
                <input
                  type="password"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Parolni o‘zgartirish
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-2">
              <MonitorDown className="w-4 h-4 text-teal-700" />
              Windows kompyuter uchun .exe dastur yig‘ish
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed mb-3">
              Loyiha ichiga <code className="font-mono text-slate-800">electron/main.cjs</code> va{' '}
              <code className="font-mono text-slate-800">electron-builder.json</code> tayyorlab qo‘yilgan.
              Kodni kompyuteringizga yuklab olib, quyidagi buyruqlar bilan mustaqil ishlaydigan Windows{' '}
              <code className="font-mono text-slate-800">.exe</code> o‘rnatuvchisini yarating:
            </p>
            <pre className="bg-slate-950 text-slate-100 text-xs font-mono p-3.5 rounded-lg overflow-x-auto leading-relaxed">
{`npm install
npm install -D electron electron-builder
npm run dist:win`}
            </pre>
          </div>
        </div>
      </div>

      {/* Local Audit Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Mahalliy harakatlar jurnali (oxirgi yozuvlar)
          </h3>
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-medium">Vaqt</th>
                <th className="py-2.5 px-4 font-medium">Inspektor</th>
                <th className="py-2.5 px-4 font-medium">Harakat</th>
                <th className="py-2.5 px-4 font-medium">Manzil / Papka</th>
                <th className="py-2.5 px-4 font-medium">Tafsilot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatDateTimeUz(log.timestamp)}
                  </td>
                  <td className="py-2.5 px-4 text-slate-800 whitespace-nowrap">{log.actor}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{log.action}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{log.target}</td>
                  <td className="py-2.5 px-4 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
