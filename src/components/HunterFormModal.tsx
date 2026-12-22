import React, { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import type { HunterRecord, WeaponRecord, WeaponType } from '../types';

interface HunterFormModalProps {
  initial?: HunterRecord | null;
  onClose: () => void;
  onSave: (payload: Partial<HunterRecord>, existingId?: string) => Promise<void>;
}

const emptyWeapon = (defaultAddress = ''): WeaponRecord => ({
  id: `w_${Math.random().toString(36).slice(2, 9)}`,
  type: 'Silliq stvolli',
  model: '',
  caliber: '12/76',
  serialNumber: '',
  manufactureYear: String(new Date().getFullYear() - 3),
  permitSeries: 'ROX',
  permitNumber: '',
  issuedDate: new Date().toISOString().slice(0, 10),
  expiryDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 1095).toISOString().slice(0, 10),
  storageAddress: defaultAddress,
  notes: '',
});

export const HunterFormModal: React.FC<HunterFormModalProps> = ({ initial, onClose, onSave }) => {
  const [fullName, setFullName] = useState(initial?.fullName || '');
  const [pinfl, setPinfl] = useState(initial?.pinfl || '');
  const [passportSeriesNumber, setPassportSeriesNumber] = useState(initial?.passportSeriesNumber || '');
  const [birthDate, setBirthDate] = useState(initial?.birthDate || '');
  const [phone, setPhone] = useState(initial?.phone || '+998 ');
  const [region, setRegion] = useState(initial?.region || 'Toshkent viloyati');
  const [district, setDistrict] = useState(initial?.district || '');
  const [address, setAddress] = useState(initial?.address || '');
  const [hunterCardNumber, setHunterCardNumber] = useState(initial?.hunterCardNumber || '');
  const [hunterCardIssuedDate, setHunterCardIssuedDate] = useState(initial?.hunterCardIssuedDate || '');
  const [medicalCertNumber, setMedicalCertNumber] = useState(initial?.medicalCertNumber || '');
  const [medicalCertExpiry, setMedicalCertExpiry] = useState(
    initial?.medicalCertExpiry || new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString().slice(0, 10)
  );
  const [safeInspectionDate, setSafeInspectionDate] = useState(
    initial?.safeInspectionDate || new Date().toISOString().slice(0, 10)
  );
  const [safeInspectionStatus, setSafeInspectionStatus] = useState<HunterRecord['safeInspectionStatus']>(
    initial?.safeInspectionStatus || 'Talabga javob beradi'
  );
  const [birthPlace, setBirthPlace] = useState(initial?.birthPlace || '');
  const [workplace, setWorkplace] = useState(initial?.workplace || '');
  const [hunterMemberSinceYear, setHunterMemberSinceYear] = useState(initial?.hunterMemberSinceYear || '');
  const [ownershipStartDate, setOwnershipStartDate] = useState(initial?.ownershipStartDate || '');
  const [priorLegalNotes, setPriorLegalNotes] = useState(initial?.priorLegalNotes || '');
  const [weapons, setWeapons] = useState<WeaponRecord[]>(
    initial?.weapons?.length ? initial.weapons : [emptyWeapon(initial?.address || '')]
  );

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const updateWeapon = (idx: number, patch: Partial<WeaponRecord>) => {
    setWeapons((prev) => prev.map((w, i) => (i === idx ? { ...w, ...patch } : w)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPinfl = pinfl.replace(/\D/g, '');
    if (cleanPinfl.length !== 14) {
      setError('JSHSHIR aniq 14 ta raqamdan iborat bo‘lishi kerak');
      return;
    }
    if (!fullName.trim()) {
      setError('Ovchi F.I.Sh kiritilishi shart');
      return;
    }
    if (weapons.some((w) => !w.model.trim() || !w.serialNumber.trim())) {
      setError('Har bir qurolning modeli va seriya raqamini kiriting');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          fullName: fullName.trim(),
          pinfl: cleanPinfl,
          passportSeriesNumber: passportSeriesNumber.trim().toUpperCase(),
          birthDate,
          phone: phone.trim(),
          region: region.trim(),
          district: district.trim(),
          address: address.trim(),
          hunterCardNumber: hunterCardNumber.trim(),
          hunterCardIssuedDate,
          medicalCertNumber: medicalCertNumber.trim(),
          medicalCertExpiry,
          safeInspectionDate,
          safeInspectionStatus,
          birthPlace: birthPlace.trim(),
          workplace: workplace.trim(),
          hunterMemberSinceYear: hunterMemberSinceYear.trim(),
          ownershipStartDate,
          priorLegalNotes: priorLegalNotes.trim(),
          weapons: weapons.map((w) => ({
            ...w,
            storageAddress: w.storageAddress.trim() || address.trim(),
          })),
        },
        initial?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {initial ? 'Ovchi ma’lumotlarini tahrirlash' : 'Yangi ovchi va shaxsiy papka yaratish'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Saqlash bosilganda kompyuterda ovchining alohida papkasi avtomatik ochiladi yoki yangilanadi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">1. Shaxsiy ma’lumotlar</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">F.I.Sh (To‘liq) *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Karimov Rustam Baxtiyorovich"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">JSHSHIR (14 raqam) *</label>
                <input
                  type="text"
                  value={pinfl}
                  onChange={(e) => setPinfl(e.target.value.replace(/\D/g, '').slice(0, 14))}
                  disabled={Boolean(initial)}
                  placeholder="31405885210014"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums disabled:bg-slate-100 focus:outline-none focus:border-teal-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Pasport / ID seriya va raqami</label>
                <input
                  type="text"
                  value={passportSeriesNumber}
                  onChange={(e) => setPassportSeriesNumber(e.target.value)}
                  placeholder="AD 4829104"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono uppercase focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tug‘ilgan sanasi</label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Telefon raqami</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 123-45-67"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Viloyat / Shahar</label>
                <input
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="Toshkent viloyati"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tuman / Shahar</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Bo‘stonliq tumani"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Doimiy manzil (MFY, ko‘cha, uy)</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Amir Temur ko‘chasi, 42-uy"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              2. Ovchilik guvohnomasi, tibbiy ko‘rik va seyf tekshiruvi
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ovchilik guvohnomasi №</label>
                <input
                  type="text"
                  value={hunterCardNumber}
                  onChange={(e) => setHunterCardNumber(e.target.value)}
                  placeholder="OV-2023-04812"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Guvohnoma berilgan sana</label>
                <input
                  type="date"
                  value={hunterCardIssuedDate}
                  onChange={(e) => setHunterCardIssuedDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">086/u tibbiy ma’lumotnoma №</label>
                <input
                  type="text"
                  value={medicalCertNumber}
                  onChange={(e) => setMedicalCertNumber(e.target.value)}
                  placeholder="086-TIB-77412"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tibbiy ko‘rik tugash sanasi</label>
                <input
                  type="date"
                  value={medicalCertExpiry}
                  onChange={(e) => setMedicalCertExpiry(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Seyf tekshiruvi sanasi</label>
                <input
                  type="date"
                  value={safeInspectionDate}
                  onChange={(e) => setSafeInspectionDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm tabular-nums focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Seyf holati xulosasi</label>
                <select
                  value={safeInspectionStatus}
                  onChange={(e) =>
                    setSafeInspectionStatus(e.target.value as HunterRecord['safeInspectionStatus'])
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-teal-700"
                >
                  <option value="Talabga javob beradi">Talabga javob beradi</option>
                  <option value="Tekshiruv kutilmoqda">Tekshiruv kutilmoqda</option>
                  <option value="Kamchilik aniqlangan">Kamchilik aniqlangan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tug‘ilgan joyi (QUROL-A+K)</label>
                <input
                  type="text"
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  placeholder="Navoiy viloyati, ..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ish joyi (Ma’lumotnoma)</label>
                <input
                  type="text"
                  value={workplace}
                  onChange={(e) => setWorkplace(e.target.value)}
                  placeholder="Korxona / tashkilot nomi"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">A’zolik yili</label>
                  <input
                    type="text"
                    value={hunterMemberSinceYear}
                    onChange={(e) => setHunterMemberSinceYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="2018"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Staj boshlanishi</label>
                  <input
                    type="date"
                    value={ownershipStartDate}
                    onChange={(e) => setOwnershipStartDate(e.target.value)}
                    className="w-full px-2 py-2 border border-slate-300 rounded-lg text-xs tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sud / probatsiya bo‘yicha qo‘shimcha izoh (Ma’lumotnoma uchun, ixtiyoriy)
                </label>
                <input
                  type="text"
                  value={priorLegalNotes}
                  onChange={(e) => setPriorLegalNotes(e.target.value)}
                  placeholder="Bo‘sh qoldirilsa, standart toza tekshiruv matni chiqadi"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                3. Ro‘yxatga olingan ov qurollari ({weapons.length} ta)
              </h3>
              <button
                type="button"
                onClick={() => setWeapons((prev) => [...prev, emptyWeapon(address)])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Yana qurol qo‘shish
              </button>
            </div>

            <div className="space-y-4">
              {weapons.map((w, idx) => (
                <div key={w.id} className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-700">Qurol #{idx + 1}</span>
                    {weapons.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setWeapons((prev) => prev.filter((_, i) => i !== idx))}
                        className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        O‘chirish
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Qurol turi</label>
                      <select
                        value={w.type}
                        onChange={(e) => updateWeapon(idx, { type: e.target.value as WeaponType })}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-teal-700"
                      >
                        <option value="Silliq stvolli">Silliq stvolli</option>
                        <option value="O‘yiq stvolli">O‘yiq stvolli</option>
                        <option value="Kombinatsiyalangan">Kombinatsiyalangan</option>
                        <option value="Pnevmatik">Pnevmatik</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Modeli / Markasi *</label>
                      <input
                        type="text"
                        value={w.model}
                        onChange={(e) => updateWeapon(idx, { model: e.target.value })}
                        placeholder="MP-155 / TOZ-34"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-teal-700"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Kalibri</label>
                      <input
                        type="text"
                        value={w.caliber}
                        onChange={(e) => updateWeapon(idx, { caliber: e.target.value })}
                        placeholder="12/76"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-white focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Seriya raqami *</label>
                      <input
                        type="text"
                        value={w.serialNumber}
                        onChange={(e) => updateWeapon(idx, { serialNumber: e.target.value })}
                        placeholder="1915508421"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-white focus:outline-none focus:border-teal-700"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Ruxsatnoma seriya / №</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={w.permitSeries}
                          onChange={(e) => updateWeapon(idx, { permitSeries: e.target.value })}
                          placeholder="ROX"
                          className="w-20 px-2 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-white focus:outline-none focus:border-teal-700"
                        />
                        <input
                          type="text"
                          value={w.permitNumber}
                          onChange={(e) => updateWeapon(idx, { permitNumber: e.target.value })}
                          placeholder="048291"
                          className="flex-1 min-w-0 px-2.5 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-white focus:outline-none focus:border-teal-700"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Ishlab chiqarilgan yili</label>
                      <input
                        type="text"
                        value={w.manufactureYear}
                        onChange={(e) => updateWeapon(idx, { manufactureYear: e.target.value })}
                        placeholder="2019"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums bg-white focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Berilgan sanasi</label>
                      <input
                        type="date"
                        value={w.issuedDate}
                        onChange={(e) => updateWeapon(idx, { issuedDate: e.target.value })}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm tabular-nums bg-white focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1 font-medium text-slate-800">
                        Amal qilish muddati *
                      </label>
                      <input
                        type="date"
                        value={w.expiryDate}
                        onChange={(e) => updateWeapon(idx, { expiryDate: e.target.value })}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm tabular-nums bg-white focus:outline-none focus:border-teal-700"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Stvollar soni</label>
                      <input
                        type="text"
                        value={w.barrelCount || ''}
                        onChange={(e) => updateWeapon(idx, { barrelCount: e.target.value })}
                        placeholder="1-stvolli / 2-stvolli"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Ishlab chiq. davlati</label>
                      <input
                        type="text"
                        value={w.manufacturerCountry || ''}
                        onChange={(e) => updateWeapon(idx, { manufacturerCountry: e.target.value })}
                        placeholder="ROSSIYA / TURKIYA"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Ishlab chiqaruvchi (17)</label>
                      <select
                        value={w.manufacturerOrigin || '1'}
                        onChange={(e) => updateWeapon(idx, { manufacturerOrigin: e.target.value as '1' | '2' })}
                        className="w-full px-2 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                      >
                        <option value="1">1 — Mahalliy / Rossiya</option>
                        <option value="2">2 — Xorijiy</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">Maqsad (18)</label>
                        <select
                          value={w.weaponPurposeCode || '3'}
                          onChange={(e) => updateWeapon(idx, { weaponPurposeCode: e.target.value as '1' | '2' | '3' | '4' })}
                          className="w-full px-1.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          <option value="1">1-Jang</option>
                          <option value="2">2-Sport</option>
                          <option value="3">3-Ov</option>
                          <option value="4">4-O‘quv</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 mb-1">Egalik (19)</label>
                        <select
                          value={w.ownershipRightCode || '4'}
                          onChange={(e) => updateWeapon(idx, { ownershipRightCode: e.target.value as '1' | '2' | '3' | '4' | '5' })}
                          className="w-full px-1.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          <option value="1">1-Shax.</option>
                          <option value="2">2-Taqd.</option>
                          <option value="3">3-Tash.</option>
                          <option value="4">4-Ov h.</option>
                          <option value="5">5-Ovsz</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {saving ? 'Saqlanmoqda...' : initial ? 'O‘zgarishlarni saqlash' : 'Saqlash va papka ochish'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
