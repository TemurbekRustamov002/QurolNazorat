import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  FolderOpen,
  Upload,
  Download,
  Trash2,
  FileText,
  Edit3,
  FilePlus2,
  Smartphone,
  Camera,
  Printer,
  User,
} from 'lucide-react';
import type { HunterWithFiles, RegistrySettings, VaultFileEntry } from '../types';
import { daysUntil, formatBytes, formatDateTimeUz, formatRemainingLabel, getExpirySeverity } from '../utils/dates';
import { calculateTenureUz } from '../utils/uzbekText';

interface HunterDossierDrawerProps {
  hunter: HunterWithFiles;
  token: string;
  noticeDays: number;
  settings?: RegistrySettings;
  onClose: () => void;
  onEdit: (hunter: HunterWithFiles) => void;
  onDelete: (hunterId: string) => Promise<void>;
  onGenerateApplication: (hunterId: string, weaponId?: string) => void;
  onOpenPhoneScanner: (hunterId: string) => void;
  onHunterUpdated: (updated: HunterWithFiles) => void;
}

export const HunterDossierDrawer: React.FC<HunterDossierDrawerProps> = ({
  hunter,
  token,
  noticeDays,
  settings,
  onClose,
  onEdit,
  onDelete,
  onGenerateApplication,
  onOpenPhoneScanner,
  onHunterUpdated,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [viewMode, setViewMode] = useState<'form' | 'files'>('form');
  const [uploading, setUploading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Securely fetch portrait photo with Bearer token (no token in query string)
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    if (!hunter.hasPhoto) {
      setPhotoUrl(null);
      return;
    }

    fetch(`/api/hunters/${hunter.id}/photo?t=${Date.now()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setPhotoUrl(objectUrl);
      })
      .catch(() => {
        if (active) setPhotoUrl(null);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [hunter.id, hunter.hasPhoto, hunter.updatedAt, token]);

  const readAsBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const idx = result.indexOf(',');
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Faylni o‘qib bo‘lmadi'));
      reader.readAsDataURL(file);
    });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingPhoto(true);
    try {
      const base64 = await readAsBase64(file);
      const res = await fetch(`/api/hunters/${hunter.id}/photo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ base64 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rasmni yuklashda xatolik');
      onHunterUpdated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rasmni yuklab bo‘lmadi');
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleDeletePhoto = async () => {
    setError('');
    setUploadingPhoto(true);
    try {
      const res = await fetch(`/api/hunters/${hunter.id}/photo`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rasmni o‘chirishda xatolik');
      onHunterUpdated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rasmni o‘chirib bo‘lmadi');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const base64 = await readAsBase64(file);
      const res = await fetch(`/api/hunters/${hunter.id}/files`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fileName: file.name, base64 }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Yuklashda xatolik');
      }
      onHunterUpdated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Faylni yuklab bo‘lmadi');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadFile = async (entry: VaultFileEntry) => {
    setError('');
    try {
      const res = await fetch(
        `/api/hunters/${hunter.id}/files/${entry.category}/${encodeURIComponent(entry.name)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) throw new Error('Faylni yuklab bo‘lmadi');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = entry.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklab olishda xatolik');
    }
  };

  const handleDeleteFile = async (entry: VaultFileEntry) => {
    setError('');
    try {
      const res = await fetch(
        `/api/hunters/${hunter.id}/files/${entry.category}/${encodeURIComponent(entry.name)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'O‘chirib bo‘lmadi');
      onHunterUpdated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Faylni o‘chirib bo‘lmadi');
    }
  };

  const medDays = daysUntil(hunter.medicalCertExpiry);
  const medSeverity = getExpirySeverity(medDays, noticeDays);

  const tenureStartDate =
    hunter.ownershipStartDate ||
    hunter.weapons[0]?.issuedDate ||
    (hunter.hunterMemberSinceYear ? `${hunter.hunterMemberSinceYear}-01-01` : '');

  const tenure = useMemo(
    () => calculateTenureUz(tenureStartDate),
    [tenureStartDate]
  );

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/60 flex justify-end print:static print:bg-white">
      <div className="bg-white w-full max-w-4xl h-full flex flex-col border-l border-slate-200 shadow-2xl print:max-w-none print:border-0 print:shadow-none">
        {/* Top Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0 no-print">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-mono truncate">
              {hunter.folderPathDisplay}
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mt-0.5 truncate">
              Ovchining shaxsiy kartochkasi (shablon forma)
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action & Tab Toolbar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('form')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'form' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Shaxsiy varaq (forma)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('files')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'files' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Papka fayllari ({hunter.files.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onGenerateApplication(hunter.id, hunter.weapons[0]?.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Hujjat / Ariza
            </button>
            <button
              type="button"
              onClick={() => onEdit(hunter)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Tahrirlash
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Chop etish
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                title="O‘chirish"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onDelete(hunter.id)}
                  className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap"
                >
                  O‘chirish
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded-md whitespace-nowrap"
                >
                  Bekor
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/60 print:bg-white print:p-0">
          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 no-print">
              {error}
            </div>
          )}

          {viewMode === 'form' && (
            <div className="bg-white border-2 border-slate-800 rounded-sm p-6 sm:p-8 space-y-6 print:border print:p-6">
              {/* Official Form Header */}
              <div className="text-center border-b-2 border-slate-800 pb-3 space-y-0.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  {settings?.ministryHeaderTop || 'O‘ZBEKISTON RESPUBLIKASI ICHKI ISHLAR VAZIRLIGI'}
                </div>
                <div className="text-[11px] font-semibold uppercase text-slate-700">
                  {settings?.cityOfficeName || 'Nazorat-litsenziyalash bo‘limi'}
                </div>
                <div className="text-base font-bold tracking-[0.14em] text-slate-950 pt-1">
                  OVCHINING SHAXSIY HISOB VARAQASI
                </div>
              </div>

              {/* Photo + Core Identity Block */}
              <div className="flex flex-col sm:flex-row gap-6 items-start">
                {/* 3x4 Portrait Photo Box */}
                <div className="shrink-0 flex flex-col items-center gap-2">
                  <div className="w-[126px] h-[168px] border-2 border-slate-800 bg-slate-100 flex items-center justify-center overflow-hidden relative">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={hunter.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="text-center p-2 text-slate-400">
                        <User className="w-10 h-10 mx-auto mb-1 stroke-1" />
                        <div className="text-[10px] font-medium uppercase tracking-wide">3×4 foto</div>
                      </div>
                    )}
                  </div>

                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />

                  <div className="flex items-center gap-1.5 no-print">
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded transition-colors whitespace-nowrap"
                    >
                      <Camera className="w-3 h-3" />
                      {uploadingPhoto ? 'Yuklan...' : photoUrl ? 'Almashtirish' : 'Rasm yuklash'}
                    </button>
                    {photoUrl && (
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={handleDeletePhoto}
                        title="Rasmni o‘chirish"
                        aria-label="Rasmni o‘chirish"
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Structured Identity Table */}
                <div className="flex-1 w-full overflow-x-auto">
                  <table className="w-full border-collapse text-xs border border-slate-700">
                    <tbody>
                      <tr>
                        <th className="w-40 bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                          F.I.Sh (to‘liq)
                        </th>
                        <td colSpan={3} className="border border-slate-500 px-3 py-2 font-bold text-sm text-slate-950">
                          {hunter.fullName}
                        </td>
                      </tr>
                      <tr>
                        <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                          JSHSHIR
                        </th>
                        <td className="border border-slate-500 px-3 py-2 font-mono tabular-nums text-slate-900">
                          {hunter.pinfl}
                        </td>
                        <th className="w-32 bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                          Pasport / ID
                        </th>
                        <td className="border border-slate-500 px-3 py-2 font-mono text-slate-900">
                          {hunter.passportSeriesNumber || '—'}
                        </td>
                      </tr>
                      <tr>
                        <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                          Tug‘ilgan sana
                        </th>
                        <td className="border border-slate-500 px-3 py-2 font-mono tabular-nums text-slate-900">
                          {hunter.birthDate || '—'}
                        </td>
                        <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                          Telefon
                        </th>
                        <td className="border border-slate-500 px-3 py-2 font-mono tabular-nums text-slate-900">
                          {hunter.phone || '—'}
                        </td>
                      </tr>
                      <tr>
                        <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                          Tug‘ilgan joyi
                        </th>
                        <td colSpan={3} className="border border-slate-500 px-3 py-2 text-slate-900">
                          {hunter.birthPlace || `${hunter.region}, ${hunter.district}`}
                        </td>
                      </tr>
                      <tr>
                        <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                          Doimiy manzili
                        </th>
                        <td colSpan={3} className="border border-slate-500 px-3 py-2 text-slate-900">
                          {hunter.region}, {hunter.district}, {hunter.address}
                        </td>
                      </tr>
                      <tr>
                        <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                          Ish joyi
                        </th>
                        <td colSpan={3} className="border border-slate-500 px-3 py-2 text-slate-900">
                          {hunter.workplace || '—'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Section 2: Licensing, Medical & Safe Inspection */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                  2. Ovchilik guvohnomasi, tibbiy ko‘rik va nazorat ma’lumotlari
                </h3>
                <table className="w-full border-collapse text-xs border border-slate-700">
                  <tbody>
                    <tr>
                      <th className="w-44 bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                        Ovchilik guvohnomasi №
                      </th>
                      <td className="border border-slate-500 px-3 py-2 font-mono text-slate-900">
                        {hunter.hunterCardNumber || '—'}
                      </td>
                      <th className="w-40 bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                        Berilgan / A’zolik yili
                      </th>
                      <td className="border border-slate-500 px-3 py-2 font-mono tabular-nums text-slate-900">
                        {hunter.hunterCardIssuedDate || '—'}
                        {hunter.hunterMemberSinceYear ? ` (${hunter.hunterMemberSinceYear}-yildan)` : ''}
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                        086/u tibbiy ma’lumotnoma
                      </th>
                      <td className="border border-slate-500 px-3 py-2 font-mono text-slate-900">
                        {hunter.medicalCertNumber || '—'}
                      </td>
                      <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                        Amal qilish muddati
                      </th>
                      <td className="border border-slate-500 px-3 py-2 font-mono tabular-nums">
                        <span className="text-slate-900">{hunter.medicalCertExpiry || '—'}</span>{' '}
                        <span
                          className={`font-semibold ${
                            medSeverity === 'expired'
                              ? 'text-red-700'
                              : medSeverity === 'urgent'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          ({formatRemainingLabel(medDays)})
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                        Seyf tekshiruvi holati
                      </th>
                      <td className="border border-slate-500 px-3 py-2 text-slate-900 font-medium">
                        {hunter.safeInspectionStatus}
                      </td>
                      <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                        Oxirgi tekshiruv sanasi
                      </th>
                      <td className="border border-slate-500 px-3 py-2 font-mono tabular-nums text-slate-900">
                        {hunter.safeInspectionDate || '—'}
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                        Qurol egalik staji
                      </th>
                      <td colSpan={3} className="border border-slate-500 px-3 py-2 text-slate-900">
                        {tenureStartDate ? (
                          <span>
                            <span className="font-mono">{tenureStartDate}</span> dan buyon —{' '}
                            <strong>{tenure.formattedText}</strong>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-100 border border-slate-500 px-3 py-2 text-left font-semibold text-slate-700">
                        Sud / probatsiya izohi
                      </th>
                      <td colSpan={3} className="border border-slate-500 px-3 py-2 text-slate-900">
                        {hunter.priorLegalNotes || 'Salbiy holatlar qayd etilmagan'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Section 3: Registered Weapons Table */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2">
                  3. Ro‘yxatga olingan qurollar ({hunter.weapons.length} ta)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs border border-slate-700">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700">
                        <th className="border border-slate-500 px-2 py-2 text-center">T/r</th>
                        <th className="border border-slate-500 px-2.5 py-2 text-left">Turi / Modeli</th>
                        <th className="border border-slate-500 px-2.5 py-2 text-left">Kalibr / Stvol</th>
                        <th className="border border-slate-500 px-2.5 py-2 text-left">Seriya / Yili</th>
                        <th className="border border-slate-500 px-2.5 py-2 text-left">Ruxsatnoma</th>
                        <th className="border border-slate-500 px-2.5 py-2 text-left">Muddat</th>
                        <th className="border border-slate-500 px-2 py-2 text-center">Kodlar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hunter.weapons.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="border border-slate-500 px-3 py-4 text-center text-slate-500">
                            Qurollar ro‘yxatga olinmagan
                          </td>
                        </tr>
                      ) : (
                        hunter.weapons.map((w, idx) => {
                          const days = daysUntil(w.expiryDate);
                          const sev = getExpirySeverity(days, noticeDays);
                          return (
                            <tr key={w.id}>
                              <td className="border border-slate-500 px-2 py-2 text-center font-mono">{idx + 1}</td>
                              <td className="border border-slate-500 px-2.5 py-2">
                                <div className="font-semibold text-slate-900">{w.model}</div>
                                <div className="text-[11px] text-slate-600">{w.type}</div>
                              </td>
                              <td className="border border-slate-500 px-2.5 py-2 font-mono">
                                <div>{w.caliber}</div>
                                <div className="text-[11px] text-slate-600">{w.barrelCount || '1-stvolli'}</div>
                              </td>
                              <td className="border border-slate-500 px-2.5 py-2 font-mono">
                                <div>{w.serialNumber}</div>
                                <div className="text-[11px] text-slate-600">
                                  {w.manufactureYear || '—'} · {w.manufacturerCountry || 'ROSSIYA'}
                                </div>
                              </td>
                              <td className="border border-slate-500 px-2.5 py-2 font-mono">
                                <div>{w.permitSeries} {w.permitNumber}</div>
                                <div className="text-[11px] text-slate-600">{w.issuedDate}</div>
                              </td>
                              <td className="border border-slate-500 px-2.5 py-2 font-mono tabular-nums">
                                <div className="text-slate-900">{w.expiryDate}</div>
                                <div
                                  className={`text-[11px] font-semibold ${
                                    sev === 'expired'
                                      ? 'text-red-700'
                                      : sev === 'urgent'
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                  }`}
                                >
                                  {formatRemainingLabel(days)}
                                </div>
                              </td>
                              <td className="border border-slate-500 px-2 py-2 text-center font-mono text-[11px] text-slate-700">
                                {w.manufacturerOrigin || '1'}/{w.weaponPurposeCode || '3'}/{w.ownershipRightCode || '4'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="text-[11px] text-slate-500 mt-1.5">
                  Kodlar tartibi: Ishlab chiqaruvchi (17) / Maqsad (18) / Egalik huquqi (19).
                </div>
              </div>

              {/* Footer signature line for print */}
              <div className="pt-4 border-t border-slate-300 flex flex-wrap justify-between gap-4 text-xs text-slate-600">
                <div>
                  Oxirgi yangilanish: <span className="font-mono tabular-nums">{formatDateTimeUz(hunter.updatedAt)}</span>
                </div>
                <div>
                  Inspektor imzosi: _______________________
                </div>
              </div>
            </div>
          )}

          {viewMode === 'files' && (
            <section className="space-y-4 no-print">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-teal-700" />
                    Shaxsiy papka fayllari ({hunter.files.length} ta)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Faqat shu ovchiga tegishli hujjatlar va shakllantirilgan arizalar alohida saqlanadi.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => onOpenPhoneScanner(hunter.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Telefondan skanerlash
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Yuklanmoqda...' : 'Fayl yuklash'}
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 bg-white overflow-hidden">
                {hunter.files.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Shaxsiy papkada hali fayllar yo‘q. Pasport nusxasi, tibbiy ma’lumotnoma yoki ariza yuklang.
                  </div>
                ) : (
                  hunter.files.map((file) => (
                    <div
                      key={`${file.category}_${file.name}`}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">{file.name}</div>
                          <div className="text-xs text-slate-500 flex items-center gap-2 tabular-nums">
                            <span>
                              {file.category === 'arizalar'
                                ? 'Arizalar papkasi'
                                : file.category === 'hujjatlar'
                                  ? 'Hujjatlar papkasi'
                                  : 'Tizim anketasi'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{formatBytes(file.size)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDateTimeUz(file.modifiedAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(file)}
                          aria-label="Yuklab olish"
                          title="Yuklab olish"
                          className="p-2 text-slate-500 hover:text-teal-700 hover:bg-slate-100 rounded-lg"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {file.category !== 'meta' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteFile(file)}
                            aria-label="O‘chirish"
                            title="O‘chirish"
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
