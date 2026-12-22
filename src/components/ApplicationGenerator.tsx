import React, { useEffect, useMemo, useState } from 'react';
import { Printer, FolderCheck, FileDown, CheckCircle2 } from 'lucide-react';
import type {
  ApplicationFormPayload,
  ApplicationPurpose,
  HunterWithFiles,
  RegistrySettings,
} from '../types';

interface ApplicationGeneratorProps {
  hunters: HunterWithFiles[];
  settings: RegistrySettings;
  token: string;
  preselectedHunterId?: string;
  preselectedWeaponId?: string;
  onHunterUpdated: (updated: HunterWithFiles) => void;
}

const PURPOSES: ApplicationPurpose[] = [
  'Ruxsatnoma muddatini uzaytirish',
  'Yangi ov qurolini sotib olishga ruxsatnoma olish',
  'Sotib olingan ov qurolini ro‘yxatga olish (ROX)',
  'Qurolni boshqa shaxsga qayta rasmiylashtirish',
  'Yo‘qolgan yoki yaroqsiz ruxsatnomani dublikat sifatida tiklash' as unknown as ApplicationPurpose,
  'Yashash manzili o‘zgarganligi sababli hisobga qo‘yish',
];

const PURPOSE_OPTIONS: ApplicationPurpose[] = [
  'Ruxsatnoma muddatini uzaytirish',
  'Yangi ov qurolini sotib olishga ruxsatnoma olish',
  'Sotib olingan ov qurolini ro‘yxatga olish (ROX)',
  'Qurolni boshqa shaxsga qayta rasmiylashtirish',
  'Yo‘qolgan yoki yaroqsiz ruxsatnoma dublikatini olish',
  'Yashash manzili o‘zgarganligi sababli hisobga qo‘yish',
];

const DEFAULT_ATTACHMENTS_BY_PURPOSE: Record<ApplicationPurpose, string[]> = {
  'Ruxsatnoma muddatini uzaytirish': [
    'Pasport / ID karta nusxasi',
    'Amaldagi qurol ruxsatnomasi (ROX) asli',
    '086/u shaklidagi tibbiy ma’lumotnoma (psixonevrologik va narkologik ko‘rik bilan)',
    'Seyf mavjudligi va saqlash sharoiti dalolatnomasi',
    'Davlat boji to‘langanligi haqida kvitansiya',
    '3x4 o‘lchamdagi 2 dona fotosurat',
  ],
  'Yangi ov qurolini sotib olishga ruxsatnoma olish': [
    'Pasport / ID karta nusxasi',
    'Ovchilik guvohnomasi nusxasi',
    '086/u shaklidagi tibbiy ma’lumotnoma',
    'Profilaktika inspektori tomonidan tuzilgan seyf tekshiruvi dalolatnomasi',
    'Davlat boji to‘langanligi haqida kvitansiya',
  ],
  'Sotib olingan ov qurolini ro‘yxatga olish (ROX)': [
    'Do‘kondan berilgan xarid cheki va hisob-faktura (dublikat)',
    'Qurol pasporti va zavod sertifikati nusxasi',
    'Sotib olish ruxsatnomasining qolgan qismi',
    'Davlat boji to‘langanligi haqida kvitansiya',
  ],
  'Qurolni boshqa shaxsga qayta rasmiylashtirish': [
    'Pasport / ID karta nusxasi',
    'Amaldagi qurol ruxsatnomasi (ROX) asli',
    'Qabul qiluvchi shaxsning qurol sotib olish ruxsatnomasi',
  ],
  'Yo‘qolgan yoki yaroqsiz ruxsatnoma dublikatini olish': [
    'Pasport / ID karta nusxasi',
    'Yo‘qolganlik yoki yaroqsizlik holati bo‘yicha tushuntirish xati',
    'Davlat boji to‘langanligi haqida kvitansiya',
    '3x4 o‘lchamdagi 2 dona fotosurat',
  ],
  'Yashash manzili o‘zgarganligi sababli hisobga qo‘yish': [
    'Yangi manzil bo‘yicha ro‘yxatdan o‘tganlik (propiska) ma’lumotnomasi',
    'Amaldagi qurol ruxsatnomasi (ROX) asli',
    'Yangi manzildagi seyf tekshiruvi dalolatnomasi',
  ],
};

// Keep unused variable cleaned up cleanly
void PURPOSES;

export const ApplicationGenerator: React.FC<ApplicationGeneratorProps> = ({
  hunters,
  settings,
  token,
  preselectedHunterId,
  preselectedWeaponId,
  onHunterUpdated,
}) => {
  const [hunterId, setHunterId] = useState(preselectedHunterId || hunters[0]?.id || '');
  const selectedHunter = useMemo(
    () => hunters.find((h) => h.id === hunterId) || hunters[0],
    [hunters, hunterId]
  );

  const [weaponId, setWeaponId] = useState(preselectedWeaponId || selectedHunter?.weapons[0]?.id || '');
  const [purpose, setPurpose] = useState<ApplicationPurpose>('Ruxsatnoma muddatini uzaytirish');
  const [authorityTitle, setAuthorityTitle] = useState(settings.authorityTitle);
  const [authorityHeadName, setAuthorityHeadName] = useState(settings.authorityHeadName);
  const [targetWeaponSpec, setTargetWeaponSpec] = useState('12 kalibrli silliq stvolli ov quroli');
  const [recipientFullName, setRecipientFullName] = useState('');
  const [recipientPinfl, setRecipientPinfl] = useState('');
  const [receiptNumber, setReceiptNumber] = useState('');
  const [applicationDate, setApplicationDate] = useState(new Date().toISOString().slice(0, 10));
  const [attachmentsText, setAttachmentsText] = useState(
    DEFAULT_ATTACHMENTS_BY_PURPOSE['Ruxsatnoma muddatini uzaytirish'].join('\n')
  );
  const [extraNotes, setExtraNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedFileName, setSavedFileName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (preselectedHunterId) {
      setHunterId(preselectedHunterId);
    }
  }, [preselectedHunterId]);

  useEffect(() => {
    if (preselectedWeaponId) {
      setWeaponId(preselectedWeaponId);
    } else if (selectedHunter?.weapons[0]?.id) {
      setWeaponId(selectedHunter.weapons[0].id);
    }
  }, [preselectedWeaponId, selectedHunter]);

  const handlePurposeChange = (nextPurpose: ApplicationPurpose) => {
    setPurpose(nextPurpose);
    setAttachmentsText(DEFAULT_ATTACHMENTS_BY_PURPOSE[nextPurpose].join('\n'));
    setSavedFileName('');
  };

  const selectedWeapon = useMemo(
    () => selectedHunter?.weapons.find((w) => w.id === weaponId) || selectedHunter?.weapons[0],
    [selectedHunter, weaponId]
  );

  const attachmentsList = useMemo(
    () =>
      attachmentsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    [attachmentsText]
  );

  const previewParagraph = useMemo(() => {
    if (!selectedHunter) return '';
    const wText = selectedWeapon
      ? `${selectedWeapon.type} "${selectedWeapon.model}" (${selectedWeapon.caliber} kalibr, seriya raqami ${selectedWeapon.serialNumber}, ${selectedWeapon.manufactureYear}-yil, ruxsatnoma ${selectedWeapon.permitSeries} № ${selectedWeapon.permitNumber}, amal qilish muddati ${selectedWeapon.expiryDate})`
      : targetWeaponSpec;

    switch (purpose) {
      case 'Ruxsatnoma muddatini uzaytirish':
        return `Menga tegishli bo‘lgan ${wText} rusumli ov qurolini saqlash va olib yurish ruxsatnomasining amal qilish muddati tugayotganligi munosabati bilan, amaldagi qonunchilik talablariga muvofiq ruxsatnoma muddatini navbatdagi muddatga uzaytirib berishingizni so‘rayman.`;
      case 'Yangi ov qurolini sotib olishga ruxsatnoma olish':
        return `Ovchilik faoliyatini amalga oshirish maqsadida ${targetWeaponSpec} sotib olishim uchun belgilangan tartibda qurol sotib olishga ruxsatnoma rasmiylashtirib berishingizni so‘rayman. Yashash manzilimda qurolni xavfsiz saqlash uchun talabga javob beradigan temir seyf mavjud.`;
      case 'Sotib olingan ov qurolini ro‘yxatga olish (ROX)':
        return `Qonuniy tartibda sotib olingan ${wText} rusumli ov qurolini davlat hisobiga qo‘yishingizni hamda menga qurolni saqlash va olib yurish huquqini beruvchi ROX ruxsatnomasini rasmiylashtirib berishingizni so‘rayman.`;
      case 'Qurolni boshqa shaxsga qayta rasmiylashtirish':
        return `Menga tegishli bo‘lgan ${wText} rusumli ov qurolini fuqaro ${recipientFullName || '________________'} (JSHSHIR: ${recipientPinfl || '______________'}) nomiga belgilangan tartibda qayta rasmiylashtirib (hisobdan chiqarib) berishingizni so‘rayman.`;
      case 'Yo‘qolgan yoki yaroqsiz ruxsatnoma dublikatini olish':
        return `Menga tegishli bo‘lgan ${wText} rusumli ov qurolining ruxsatnomasi yaroqsiz holga kelganligi (yoki yo‘qolganligi) sababli, belgilangan tartibda ruxsatnoma dublikatini rasmiylashtirib berishingizni so‘rayman.`;
      case 'Yashash manzili o‘zgarganligi sababli hisobga qo‘yish':
        return `Doimiy yashash manzilim (${selectedHunter.region}, ${selectedHunter.district}, ${selectedHunter.address}) o‘zgarganligi munosabati bilan menga tegishli ${wText} rusumli ov qurolini yangi manzil bo‘yicha hisobga qo‘yishingizni so‘rayman.`;
    }
  }, [selectedHunter, selectedWeapon, purpose, targetWeaponSpec, recipientFullName, recipientPinfl]);

  const handleSaveToFolder = async () => {
    if (!selectedHunter) return;
    setError('');
    setSavedFileName('');
    setSaving(true);
    try {
      const payload: ApplicationFormPayload = {
        hunterId: selectedHunter.id,
        weaponId: selectedWeapon?.id,
        purpose,
        authorityTitle,
        authorityHeadName,
        targetWeaponSpec,
        recipientFullName,
        recipientPinfl,
        receiptNumber,
        applicationDate,
        attachments: attachmentsList,
        extraNotes,
      };
      const res = await fetch('/api/applications/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Arizani saqlab bo‘lmadi');
      setSavedFileName(data.fileName);
      onHunterUpdated(data.hunter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadWord = async () => {
    if (!selectedHunter) return;
    if (!savedFileName) {
      await handleSaveToFolder();
      return;
    }
    const res = await fetch(
      `/api/hunters/${selectedHunter.id}/files/arizalar/${encodeURIComponent(savedFileName)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = savedFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (hunters.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h3 className="text-base font-semibold text-slate-900">Bazaga ovchi kiritilmagan</h3>
        <p className="text-sm text-slate-500 mt-1">
          Ariza shakllantirish uchun avval kamida bitta ovchi profilini yarating.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Configuration Form */}
      <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Ariza parametrlarini tanlash</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ovchi va ariza maqsadi tanlanganda hujjat matni avtomatik to‘ldiriladi.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Ovchini tanlang</label>
          <select
            value={selectedHunter?.id || ''}
            onChange={(e) => {
              setHunterId(e.target.value);
              setSavedFileName('');
            }}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-teal-700"
          >
            {hunters.map((h) => (
              <option key={h.id} value={h.id}>
                {h.fullName} ({h.pinfl})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Ariza maqsadi</label>
          <select
            value={purpose}
            onChange={(e) => handlePurposeChange(e.target.value as ApplicationPurpose)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-teal-700"
          >
            {PURPOSE_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {purpose !== 'Yangi ov qurolini sotib olishga ruxsatnoma olish' &&
          selectedHunter &&
          selectedHunter.weapons.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Qurolni tanlang
              </label>
              <select
                value={selectedWeapon?.id || ''}
                onChange={(e) => {
                  setWeaponId(e.target.value);
                  setSavedFileName('');
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-teal-700"
              >
                {selectedHunter.weapons.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.model} · {w.caliber} · {w.permitSeries} № {w.permitNumber} (tugaydi: {w.expiryDate})
                  </option>
                ))}
              </select>
            </div>
          )}

        {purpose === 'Yangi ov qurolini sotib olishga ruxsatnoma olish' && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sotib olinadigan qurol turi va kalibri
            </label>
            <input
              type="text"
              value={targetWeaponSpec}
              onChange={(e) => setTargetWeaponSpec(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
            />
          </div>
        )}

        {purpose === 'Qurolni boshqa shaxsga qayta rasmiylashtirish' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Qabul qiluvchi F.I.Sh
              </label>
              <input
                type="text"
                value={recipientFullName}
                onChange={(e) => setRecipientFullName(e.target.value)}
                placeholder="Aliyev Bobur..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Qabul qiluvchi JSHSHIR
              </label>
              <input
                type="text"
                value={recipientPinfl}
                onChange={(e) => setRecipientPinfl(e.target.value.replace(/\D/g, '').slice(0, 14))}
                placeholder="3150..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rahbar lavozimi</label>
            <input
              type="text"
              value={authorityTitle}
              onChange={(e) => setAuthorityTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Rahbar F.I.Sh</label>
            <input
              type="text"
              value={authorityHeadName}
              onChange={(e) => setAuthorityHeadName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Davlat boji kvitansiya №
            </label>
            <input
              type="text"
              value={receiptNumber}
              onChange={(e) => setReceiptNumber(e.target.value)}
              placeholder="KV-2026-88412"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Ariza sanasi</label>
            <input
              type="date"
              value={applicationDate}
              onChange={(e) => setApplicationDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm tabular-nums focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Ilova qilinadigan hujjatlar (har biri yangi qatordan)
          </label>
          <textarea
            rows={4}
            value={attachmentsText}
            onChange={(e) => setAttachmentsText(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs leading-relaxed focus:outline-none focus:border-teal-700"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Qo‘shimcha izoh</label>
          <input
            type="text"
            value={extraNotes}
            onChange={(e) => setExtraNotes(e.target.value)}
            placeholder="Ixtiyoriy eslatma..."
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
          />
        </div>

        {error && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        {savedFileName && (
          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>
              Ariza ovchining shaxsiy papkasiga saqlandi: <strong className="font-mono">{savedFileName}</strong>
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveToFolder}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <FolderCheck className="w-4 h-4" />
            {saving ? 'Saqlanmoqda...' : 'Papkaga saqlash (.doc)'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Chop etish / PDF
          </button>

          {savedFileName && (
            <button
              type="button"
              onClick={handleDownloadWord}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              Word yuklab olish
            </button>
          )}
        </div>
      </div>

      {/* Right A4 Live Document Preview */}
      {selectedHunter && (
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-8 md:p-12 print-only-sheet">
          <div
            className="max-w-[680px] mx-auto text-slate-950"
            style={{ fontFamily: 'Georgia, "Times New Roman", serif', lineHeight: 1.6 }}
          >
            <div className="ml-[44%] text-sm mb-8 space-y-0.5">
              <div className="font-bold">{authorityTitle}</div>
              <div>{authorityHeadName}</div>
              <div className="pt-2.5">
                Fuqaro: <span className="font-bold">{selectedHunter.fullName}</span> dan
              </div>
              <div>
                Manzil: {selectedHunter.region}, {selectedHunter.district}, {selectedHunter.address}
              </div>
              <div className="font-mono text-xs pt-0.5">
                JSHSHIR: {selectedHunter.pinfl} · Pasport: {selectedHunter.passportSeriesNumber}
              </div>
              <div className="text-xs">Telefon: {selectedHunter.phone}</div>
            </div>

            <div className="text-center font-bold tracking-[0.2em] text-base my-6">A R I Z A</div>

            <p className="text-[15px] text-justify indent-9 mb-5">{previewParagraph}</p>

            <div className="border border-slate-300 px-4 py-3 text-xs space-y-1 my-5 bg-slate-50/40">
              <div>
                <span className="font-bold">Ariza maqsadi:</span> {purpose}
              </div>
              <div>
                <span className="font-bold">Ovchilik guvohnomasi:</span>{' '}
                {selectedHunter.hunterCardNumber || '—'} (berilgan:{' '}
                {selectedHunter.hunterCardIssuedDate || '—'})
              </div>
              <div>
                <span className="font-bold">Tibbiy ma’lumotnoma (086/u):</span> №{' '}
                {selectedHunter.medicalCertNumber || '—'} (amal qilish muddati:{' '}
                {selectedHunter.medicalCertExpiry})
              </div>
              <div>
                <span className="font-bold">Seyf tekshiruvi holati:</span>{' '}
                {selectedHunter.safeInspectionStatus} ({selectedHunter.safeInspectionDate})
              </div>
              {receiptNumber && (
                <div>
                  <span className="font-bold">Davlat boji kvitansiya raqami:</span> {receiptNumber}
                </div>
              )}
              {extraNotes && (
                <div>
                  <span className="font-bold">Qo‘shimcha ma’lumot:</span> {extraNotes}
                </div>
              )}
            </div>

            <div className="my-5 text-sm">
              <div className="font-bold mb-1.5">Arizaga ilova qilinadigan hujjatlar:</div>
              <ul className="space-y-1 pl-4 text-[13.5px]">
                {attachmentsList.map((item, idx) => (
                  <li key={idx}>
                    {idx + 1}. {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between pt-10 text-sm">
              <div>
                Sana: <span className="font-bold">{applicationDate}</span>
              </div>
              <div>Imzo: ___________________ / {selectedHunter.fullName} /</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
