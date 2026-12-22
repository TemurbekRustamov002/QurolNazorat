import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  FileBadge2,
  ClipboardCheck,
  CreditCard,
  Scale,
  Printer,
  FolderCheck,
  CheckCircle2,
  Plus,
  Trash2,
  Send,
  FileDown,
} from 'lucide-react';
import type { HunterWithFiles, RegistrySettings } from '../types';
import {
  calculateFeeAmount,
  findFeeById,
  formatSom,
  type FeeActionMode,
} from '../data/bhmFees';
import {
  calculateTenureUz,
  formatUzbekDatePhrase,
  formatUzbekDateQuoted,
  getShortInitials,
  splitFullName,
} from '../utils/uzbekText';
import {
  DEFAULT_NEW_WEAPON_ATTACHMENTS,
  buildBallistikaQarorHtml,
  buildBildirgiHtml,
  buildDalolatnomaHtml,
  buildExtendedApplicationHtml,
  buildMalumotnomaHtml,
  buildNewWeaponPackageHtml,
  buildQurolCardHtml,
  buildRasmiyOgohlantirishHtml,
  buildRegionRegistrationLetterHtml,
  buildRoxPermitHtml,
} from '../utils/officialDocHtml';

type DocSubTab = 'arizalar' | 'yangi_qurol' | 'malumotnoma' | 'dalolatnoma' | 'rox_card' | 'ballistika';
type RecipientPreset = 'city' | 'region' | 'ministry';
type AppTemplateId =
  | 'buy_smooth_over4'
  | 'buy_rifled'
  | 'buy_collecting'
  | 'buy_one_gun'
  | 'register_bought'
  | 'extend_permit'
  | 'sell_realize'
  | 'cancel_permit'
  | 'destroy_unusable'
  | 'inherit_collecting'
  | 'blank_warning';

interface AppTemplateDef {
  id: AppTemplateId;
  label: string;
  defaultRecipient: RecipientPreset;
  feeIds: string[];
  feeMode: FeeActionMode;
  defaultChecklist?: boolean;
  defaultWarning?: boolean;
}

const APP_TEMPLATES: AppTemplateDef[] = [
  {
    id: 'buy_smooth_over4',
    label: 'Silliq stvolli (>4 o‘q) sotib olish',
    defaultRecipient: 'ministry',
    feeIds: ['1_b', '4'],
    feeMode: 'new',
    defaultChecklist: true,
  },
  {
    id: 'buy_rifled',
    label: 'Soyli stvolli ov qurolini sotib olish',
    defaultRecipient: 'ministry',
    feeIds: ['1_a', '4'],
    feeMode: 'new',
    defaultChecklist: true,
  },
  {
    id: 'buy_collecting',
    label: 'Kolleksiyalash (>4 o‘q) olish',
    defaultRecipient: 'region',
    feeIds: ['2_a', '8'],
    feeMode: 'new',
    defaultChecklist: true,
  },
  {
    id: 'buy_one_gun',
    label: '1 dona ov quroli sotib olish (Shahar IIB)',
    defaultRecipient: 'city',
    feeIds: ['1_b', '4'],
    feeMode: 'new',
  },
  {
    id: 'register_bought',
    label: 'Do‘kondan olingan qurolni ro‘yxatga olish',
    defaultRecipient: 'city',
    feeIds: ['4'],
    feeMode: 'new',
  },
  {
    id: 'extend_permit',
    label: 'Ruxsatnoma muddatini uzaytirish',
    defaultRecipient: 'city',
    feeIds: ['4'],
    feeMode: 'extend',
  },
  {
    id: 'sell_realize',
    label: 'Qurolni realizatsiya qilish (sotish)',
    defaultRecipient: 'city',
    feeIds: ['3'],
    feeMode: 'new',
  },
  {
    id: 'cancel_permit',
    label: 'Ruxsatnomani bekor qilish',
    defaultRecipient: 'city',
    feeIds: [],
    feeMode: 'new',
  },
  {
    id: 'destroy_unusable',
    label: 'Yaroqsiz qurolni yo‘q qilish',
    defaultRecipient: 'city',
    feeIds: [],
    feeMode: 'new',
  },
  {
    id: 'inherit_collecting',
    label: 'Meros / kolleksiyalashga rasmiylashtirish',
    defaultRecipient: 'region',
    feeIds: ['2_a'],
    feeMode: 'new',
  },
  {
    id: 'blank_warning',
    label: 'Erkin matnli ariza + rasmiy ogohlantirish',
    defaultRecipient: 'city',
    feeIds: [],
    feeMode: 'new',
    defaultWarning: true,
  },
];

const DEFAULT_CHECKLIST = [
  'Qurol saqlash va olib yurish uchun berilgan ruxsatnomadan nusxa.',
  'Ovchilik jamiyatiga a’zo bo‘lganlik bo‘yicha ovchilik biletidan nusxa.',
  'Tuman / shahar IIB JTSB xodimidan staji bo‘yicha ma’lumotnoma.',
  'Viloyat Ovchilik jamiyatidan tavsifnoma.',
  'Fuqaroning arizasi.',
];

interface DefectRow {
  issue: string;
  suggestion: string;
  deadline: string;
}

interface DocumentCenterProps {
  hunters: HunterWithFiles[];
  settings: RegistrySettings;
  token: string;
  preselectedHunterId?: string;
  preselectedWeaponId?: string;
  onHunterUpdated: (updated: HunterWithFiles) => void;
}

function getRecipientInfo(preset: RecipientPreset, settings: RegistrySettings) {
  if (preset === 'ministry') {
    return {
      title: settings.ministryTitle,
      head: settings.ministryHead,
    };
  }
  if (preset === 'region') {
    return {
      title: settings.regionLicensingTitle,
      head: settings.regionLicensingHead,
    };
  }
  return {
    title: `${settings.cityOfficeName} boshlig‘i ${settings.chiefRank}`,
    head: settings.chiefName,
  };
}

export const DocumentCenter: React.FC<DocumentCenterProps> = ({
  hunters,
  settings,
  token,
  preselectedHunterId,
  preselectedWeaponId,
  onHunterUpdated,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const bhm = settings.bhmAmount || 440000;

  const [subTab, setSubTab] = useState<DocSubTab>('arizalar');
  const [selectedHunterId, setSelectedHunterId] = useState(
    preselectedHunterId || hunters[0]?.id || ''
  );
  const [selectedWeaponId, setSelectedWeaponId] = useState(preselectedWeaponId || '');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  // Tab 1: Arizalar
  const [appTemplateId, setAppTemplateId] = useState<AppTemplateId>('buy_smooth_over4');
  const [appRecipient, setAppRecipient] = useState<RecipientPreset>('ministry');
  const [appDate, setAppDate] = useState(today);
  const [shopOrOrigin, setShopOrOrigin] = useState('ovchilik do‘konidan');
  const [customBody, setCustomBody] = useState('');
  const [deceasedName, setDeceasedName] = useState('');
  const [includeChecklist, setIncludeChecklist] = useState(true);
  const [includeWarningFooter, setIncludeWarningFooter] = useState(false);
  const [feeModeOverride, setFeeModeOverride] = useState<FeeActionMode>('new');

  // Tab 2: Ma'lumotnoma
  const [malRecipient, setMalRecipient] = useState<RecipientPreset>('ministry');
  const [malRefNumber, setMalRefNumber] = useState('');
  const [malDate, setMalDate] = useState(today);
  const [malStartDate, setMalStartDate] = useState('');
  const [malPriorNotes, setMalPriorNotes] = useState('');
  const [malExecutor, setMalExecutor] = useState(
    `${settings.inspectorRankTitle}${settings.inspectorPhone ? ` (${settings.inspectorPhone})` : ''}`
  );

  // Tab 3: Dalolatnoma & Rasmiy ogohlantirish
  const [dalMode, setDalMode] = useState<'dalolatnoma' | 'ogohlantirish'>('dalolatnoma');
  const [dalDate, setDalDate] = useState(today);
  const [dalInspector, setDalInspector] = useState(settings.inspectorRankTitle);
  const [dalParticipants, setDalParticipants] = useState('');
  const [windowBars, setWindowBars] = useState('Mavjud / talabga javob beradi');
  const [doorStrength, setDoorStrength] = useState('Temir eshik, mustahkam');
  const [wallFloorStrength, setWallFloorStrength] = useState('Mustahkam');
  const [alarmConnected, setAlarmConnected] = useState('Ulanmagan / talab etilmaydi');
  const [safeStorage, setSafeStorage] = useState('Temir seyfda, qulflangan');
  const [docsStatus, setDocsStatus] = useState('Barcha hujjatlar joyida, amal qilish muddati amalda');
  const [defects, setDefects] = useState<DefectRow[]>([]);
  const [previousResult, setPreviousResult] = useState('Kamchiliklar aniqlanmagan');
  const [dalDecision, setDalDecision] = useState('Qurolni saqlash qoidalariga muvofiq deb topildi');

  // Tab 4: ROX & QUROL-A+K
  const [cardMode, setCardMode] = useState<'rox' | 'qurol'>('rox');
  const [roxWeaponIds, setRoxWeaponIds] = useState<string[]>([]);
  const [issuerCode, setIssuerCode] = useState('A-1');

  // New tab: Yangi qurol / Viloyatga ro'yxatga olish xati
  const [newWeaponMode, setNewWeaponMode] = useState<'viloyat_xat' | 'toliq_paket'>('viloyat_xat');
  const [regRecipient, setRegRecipient] = useState<RecipientPreset>('region');
  const [regRefNumber, setRegRefNumber] = useState('');
  const [regDate, setRegDate] = useState(today);
  const [regShop, setRegShop] = useState('ovchilik do‘konidan');
  const [regInvoice, setRegInvoice] = useState('');
  const [regPurchasePermit, setRegPurchasePermit] = useState('');
  const [regAttachmentsText, setRegAttachmentsText] = useState(
    DEFAULT_NEW_WEAPON_ATTACHMENTS.join('\n')
  );
  const [regExtraNotes, setRegExtraNotes] = useState('');

  // Tab 5: Ballistika & Bildirgi
  const [balMode, setBalMode] = useState<'qaror' | 'bildirgi'>('qaror');
  const [balExpertiseType, setBalExpertiseType] = useState<'ballistika' | 'electroshock'>('ballistika');
  const [balUseRegistered, setBalUseRegistered] = useState(false);
  const [balDate, setBalDate] = useState(today);
  const [balRegistryBook, setBalRegistryBook] = useState('«e-material» axborot tizimi');
  const [balRegDate, setBalRegDate] = useState(today);
  const [balRegNumber, setBalRegNumber] = useState('');
  const [balEventName, setBalEventName] = useState('Xavfsiz va sog‘lom yurt');
  const [balIncidentDate, setBalIncidentDate] = useState(today);
  const [balIncidentTime, setBalIncidentTime] = useState('14:30');
  const [balCitizenName, setBalCitizenName] = useState('');
  const [balCitizenAddress, setBalCitizenAddress] = useState('');
  const [balCircumstance, setBalCircumstance] = useState(
    'tomonidan hech qanday hujjatlari bo‘lmagan quyidagi qurolni ixtiyoriy ravishda IIB xodimlariga topshirdi va'
  );
  const [balItemDesc, setBalItemDesc] = useState('1 (bir) dona, 12-kalibr, 1-stvolli, raqami _____ bo‘lgan ov quroli');
  const [balInspectorLine, setBalInspectorLine] = useState(`${settings.cityOfficeName} ${settings.inspectorRankTitle}`);
  const [balInspectorName, setBalInspectorName] = useState(settings.inspectorRankTitle);
  const [balIncludeCover, setBalIncludeCover] = useState(true);
  const [bilInvestigatorTitle, setBilInvestigatorTitle] = useState(`${settings.cityOfficeName} huzuridagi TG katta tergovchisi`);
  const [bilInvestigatorName, setBilInvestigatorName] = useState('');
  const [bilRepublicNote, setBilRepublicNote] = useState(
    'Viloyat IIB Tezkor ma’lumotlar bo‘limidan Respublika «Qurol» bazasi bo‘yicha tekshirilganda yo‘qotilgan yoki o‘g‘irlangan qurollar ro‘yxatidan chiqmagan.'
  );

  useEffect(() => {
    if (preselectedHunterId) setSelectedHunterId(preselectedHunterId);
    if (preselectedWeaponId) setSelectedWeaponId(preselectedWeaponId);
  }, [preselectedHunterId, preselectedWeaponId]);

  const activeHunter = useMemo(
    () => hunters.find((h) => h.id === selectedHunterId) || hunters[0] || null,
    [hunters, selectedHunterId]
  );

  useEffect(() => {
    if (!activeHunter) return;
    if (!activeHunter.weapons.some((w) => w.id === selectedWeaponId)) {
      setSelectedWeaponId(activeHunter.weapons[0]?.id || '');
    }
    setMalStartDate(
      activeHunter.ownershipStartDate ||
        activeHunter.weapons[0]?.issuedDate ||
        (activeHunter.hunterMemberSinceYear ? `${activeHunter.hunterMemberSinceYear}-01-01` : '')
    );
    setMalPriorNotes(activeHunter.priorLegalNotes || '');
    setRoxWeaponIds(activeHunter.weapons.slice(0, 2).map((w) => w.id));
  }, [activeHunter]);

  useEffect(() => {
    setMalExecutor(
      `${settings.inspectorRankTitle}${settings.inspectorPhone ? ` (${settings.inspectorPhone})` : ''}`
    );
  }, [settings.inspectorRankTitle, settings.inspectorPhone]);

  useEffect(() => {
    const tpl = APP_TEMPLATES.find((t) => t.id === appTemplateId);
    if (!tpl) return;
    setAppRecipient(tpl.defaultRecipient);
    setIncludeChecklist(Boolean(tpl.defaultChecklist));
    setIncludeWarningFooter(Boolean(tpl.defaultWarning));
    setFeeModeOverride(tpl.feeMode);
  }, [appTemplateId]);

  const activeWeapon = useMemo(() => {
    if (!activeHunter) return undefined;
    return activeHunter.weapons.find((w) => w.id === selectedWeaponId) || activeHunter.weapons[0];
  }, [activeHunter, selectedWeaponId]);

  const activeTemplate = useMemo(
    () => APP_TEMPLATES.find((t) => t.id === appTemplateId) || APP_TEMPLATES[0],
    [appTemplateId]
  );

  const computedAppFee = useMemo(() => {
    if (activeTemplate.feeIds.length === 0) return { total: 0, summaryLine: '' };
    const parts: string[] = [];
    let total = 0;
    for (const fid of activeTemplate.feeIds) {
      const fee = findFeeById(fid);
      if (!fee) continue;
      const amt = calculateFeeAmount(bhm, fee.percentOfBhm, feeModeOverride, 1);
      total += amt;
      parts.push(`${fee.code} (${fee.percentOfBhm}%): ${formatSom(amt)}`);
    }
    const modeNote = feeModeOverride === 'reissue_or_duplicate' ? ' · qayta rasmiylashtirish 50%' : '';
    return {
      total,
      summaryLine: `${parts.join(' + ')} = Jami ${formatSom(total)}${modeNote}`,
    };
  }, [activeTemplate, bhm, feeModeOverride]);

  const appTextData = useMemo(() => {
    if (!activeHunter) return { body: '', second: '' };
    const w = activeWeapon;
    const memberSince = activeHunter.hunterMemberSinceYear || activeHunter.hunterCardIssuedDate?.slice(0, 4) || '____';
    const permitFull = w ? `${w.permitSeries} ${w.permitNumber}` : '________';
    const weaponDesc = w
      ? `${w.model}, ${w.caliber}, ${w.barrelCount || '1-stvolli'}, raqami: ${w.serialNumber}`
      : 'ov quroli';
    const secondGuarantee = `O‘zbekiston ovchilar va baliqchilar sport jamiyatlari uyushmasiga ${memberSince}-yildan a’zoman. O‘qotar ov qurolini saqlash uchun sharoitlarim mavjud. O‘qotar ov qurolini saqlash, olib yurish va undan foydalanish qoidalari bilan tanishdim va ularga amal qilishimni kafolatlayman.`;

    switch (appTemplateId) {
      case 'buy_smooth_over4':
        return {
          body: 'Sizdan menga 1 (bir) dona silliq stvolli, o‘q sig‘imi 4 tadan ortiq bo‘lgan o‘qotar ov qurolini olish huquqini beruvchi ruxsatnomani rasmiylashtirib berishingizni so‘rayman.',
          second: secondGuarantee,
        };
      case 'buy_rifled':
        return {
          body: 'Sizdan menga 1 (bir) dona soyli stvolli o‘qotar ov qurolini olish huquqini beruvchi ruxsatnomani rasmiylashtirib berishingizni so‘rayman.',
          second: secondGuarantee,
        };
      case 'buy_collecting':
        return {
          body: 'Sizdan menga 1 (bir) dona silliq stvolli, o‘q sig‘imi 4 tadan ortiq bo‘lgan kolleksiyalash o‘qotar ov qurolini olish huquqini beruvchi ruxsatnomani rasmiylashtirib berishingizni so‘rayman.',
          second: secondGuarantee,
        };
      case 'buy_one_gun':
        return {
          body: 'Ushbu ariza orqali shuni yozib ma’lum qilamanki, menga 1 (bir) dona ov quroli sotib olishim uchun ruxsatnoma berilishida amaliy yordam berishingizni so‘rayman.',
          second: '',
        };
      case 'register_bought':
        return {
          body: `Ushbu ariza orqali Sizga shuni yozib ma’lum qilamanki, ${shopOrOrigin} ${weaponDesc} bo‘lgan o‘qotar ov qurolini sotib olib kelganligim sababli meni nomimga rasmiylashtirib berishingizni so‘rayman.`,
          second: '',
        };
      case 'extend_permit':
        return {
          body: `Ushbu ariza orqali shuni yozib ma’lum qilamanki, menga tegishli bo‘lgan o‘qotar ov qurolimni olib yurish va saqlashga doir ${permitFull} raqamli ruxsatnoma muddatini uzaytirib berishingizni so‘rayman.`,
          second: '',
        };
      case 'sell_realize':
        return {
          body: `Ushbu ariza orqali shuni yozib ma’lum qilamanki, menga tegishli bo‘lgan ${weaponDesc} bo‘lgan o‘qotar ov qurolimni realizatsiya qilish (sotish) huquqini beruvchi ruxsatnoma rasmiylashtirib berishingizni so‘rayman.`,
          second: '',
        };
      case 'cancel_permit':
        return {
          body: `Ushbu ariza orqali shuni yozib ma’lum qilamanki, menga tegishli bo‘lgan o‘qotar ov qurollarimni olib yurish va saqlashga doir ${permitFull} raqamli ruxsatnomasini bekor qilishingizni so‘rayman.`,
          second: '',
        };
      case 'destroy_unusable':
        return {
          body: `Ushbu ariza orqali shuni yozib ma’lum qilamanki, menga tegishli bo‘lgan ${weaponDesc} bo‘lgan ov qurolim hozirda yaroqsiz holga kelganligi sababli tegishli tartibda yo‘q qilishingizni so‘rayman.`,
          second: '',
        };
      case 'inherit_collecting':
        return {
          body: `Ushbu ariza orqali shuni yozib ma’lum qilamanki, ${deceasedName ? `marhum ${deceasedName}dan qolgan ` : ''}${weaponDesc} bo‘lgan o‘qotar ov qurolini ixtiyoriy ravishda IIB xodimlariga topshirganligim sababli, kolleksiyalash quroli sifatida meni nomimga rasmiylashtirish uchun ruxsatnoma berishingizni so‘rayman.`,
          second: '',
        };
      case 'blank_warning':
        return {
          body: customBody.trim() || 'Ushbu ariza orqali shuni yozib ma’lum qilamanki, ...',
          second: '',
        };
    }
  }, [activeHunter, activeWeapon, appTemplateId, shopOrOrigin, deceasedName, customBody]);

  const tenure = useMemo(
    () => calculateTenureUz(malStartDate, malDate),
    [malStartDate, malDate]
  );

  const malRecipientInfo = useMemo(
    () => getRecipientInfo(malRecipient, settings),
    [malRecipient, settings]
  );

  const appRecipientInfo = useMemo(
    () => getRecipientInfo(appRecipient, settings),
    [appRecipient, settings]
  );

  const regRecipientInfo = useMemo(
    () => getRecipientInfo(regRecipient, settings),
    [regRecipient, settings]
  );

  const regFeeAmount = useMemo(() => {
    const fee = findFeeById('4');
    return fee ? calculateFeeAmount(bhm, fee.percentOfBhm, 'new', 1) : bhm;
  }, [bhm]);

  const regFeeSummaryLine = useMemo(
    () => `4-band (ROX, 100% BHM): ${formatSom(regFeeAmount)}`,
    [regFeeAmount]
  );

  const regAttachmentsList = useMemo(
    () =>
      regAttachmentsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    [regAttachmentsText]
  );

  const roxSelectedWeapons = useMemo(() => {
    if (!activeHunter) return [];
    const picked = activeHunter.weapons.filter((w) => roxWeaponIds.includes(w.id));
    return (picked.length ? picked : activeHunter.weapons).slice(0, 2);
  }, [activeHunter, roxWeaponIds]);

  const effectiveBalName =
    balUseRegistered && activeHunter ? activeHunter.fullName : balCitizenName || '______________________';
  const effectiveBalAddress =
    balUseRegistered && activeHunter
      ? `${activeHunter.region}, ${activeHunter.district}, ${activeHunter.address}`
      : balCitizenAddress || '______________________';

  const saveGeneratedDoc = async (docTypeLabel: string, fileName: string, html: string, hunterId?: string) => {
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      const res = await fetch('/api/documents/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          hunterId: hunterId || undefined,
          docPrefix: fileName.replace(/\.doc$/i, ''),
          docTitle: docTypeLabel,
          html,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Hujjatni saqlashda xatolik');
      if (data.hunter) onHunterUpdated(data.hunter);
      setSaveMessage(
        data.hunter
          ? `Saqlandi: ${data.hunter.folderName}/arizalar/${data.fileName}`
          : `Umumiy arxivga saqlandi: umumiy_hujjatlar/${data.fileName}`
      );
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCurrent = () => {
    if (subTab === 'arizalar' && activeHunter) {
      const html = buildExtendedApplicationHtml({
        recipientTitle: appRecipientInfo.title,
        recipientHead: appRecipientInfo.head,
        hunter: activeHunter,
        birthYear: activeHunter.birthDate?.slice(0, 4) || '',
        applicationDate: appDate,
        title: activeTemplate.label,
        bodyText: appTextData.body,
        secondParagraph: appTextData.second || undefined,
        feeSummaryLine: computedAppFee.summaryLine || undefined,
        attachments: DEFAULT_CHECKLIST,
        includeDocsChecklist: includeChecklist,
        includeWarningFooter,
        settings,
      });
      saveGeneratedDoc(activeTemplate.label, `Ariza_${appTemplateId}_${appDate}.doc`, html, activeHunter.id);
      return;
    }

    if (subTab === 'yangi_qurol' && activeHunter) {
      if (newWeaponMode === 'viloyat_xat') {
        const html = buildRegionRegistrationLetterHtml({
          settings,
          hunter: activeHunter,
          weapon: activeWeapon,
          recipientTitle: regRecipientInfo.title,
          recipientHead: regRecipientInfo.head,
          refNumber: regRefNumber,
          docDate: regDate,
          shopOrOrigin: regShop,
          invoiceInfo: regInvoice,
          purchasePermitInfo: regPurchasePermit,
          feeSummaryLine: regFeeSummaryLine,
          attachments: regAttachmentsList,
          executorLine: malExecutor,
          extraNotes: regExtraNotes,
        });
        saveGeneratedDoc('Viloyatga ro‘yxatga olish xati', `Viloyat_xat_${regDate}.doc`, html, activeHunter.id);
      } else if (activeWeapon) {
        const html = buildNewWeaponPackageHtml({
          settings,
          hunter: activeHunter,
          weapon: activeWeapon,
          docDate: regDate,
          refNumber: regRefNumber,
          shopOrOrigin: regShop,
          invoiceInfo: regInvoice,
          purchasePermitInfo: regPurchasePermit,
          issuerCode,
          feeAmount: regFeeAmount,
          feeSummaryLine: regFeeSummaryLine,
          attachments: regAttachmentsList,
          executorLine: malExecutor,
          extraNotes: regExtraNotes,
        });
        saveGeneratedDoc('Yangi qurol hujjatlar paketi (6 ta)', `Yangi_qurol_paketi_${regDate}.doc`, html, activeHunter.id);
      } else {
        setSaveError('To‘liq paket shakllantirish uchun avval ovchi profiliga qurol qo‘shing.');
      }
      return;
    }

    if (subTab === 'malumotnoma' && activeHunter) {
      const html = buildMalumotnomaHtml({
        settings,
        hunter: activeHunter,
        recipientTitle: malRecipientInfo.title,
        recipientHead: malRecipientInfo.head,
        refNumber: malRefNumber,
        docDate: malDate,
        ownershipStartDateLabel: malStartDate ? formatUzbekDatePhrase(malStartDate) : '____-yil __-______',
        tenureText: tenure.formattedText,
        priorLegalNotes: malPriorNotes,
        executorLine: malExecutor,
      });
      saveGeneratedDoc('Ma’lumotnoma (staj)', `Malumotnoma_${malDate}.doc`, html, activeHunter.id);
      return;
    }

    if (subTab === 'dalolatnoma' && activeHunter) {
      if (dalMode === 'dalolatnoma') {
        const html = buildDalolatnomaHtml({
          settings,
          hunter: activeHunter,
          weapon: activeWeapon,
          docDate: dalDate,
          inspectorLine: dalInspector,
          participants: dalParticipants,
          windowBars,
          doorStrength,
          wallFloorStrength,
          alarmConnected,
          safeStorage,
          docsStatus,
          defects,
          previousResult,
          decision: dalDecision,
        });
        saveGeneratedDoc('Dalolatnoma', `Dalolatnoma_${dalDate}.doc`, html, activeHunter.id);
      } else {
        const html = buildRasmiyOgohlantirishHtml({
          settings,
          hunter: activeHunter,
          docDate: dalDate,
        });
        saveGeneratedDoc('Rasmiy ogohlantirish', `Rasmiy_ogohlantirish_${dalDate}.doc`, html, activeHunter.id);
      }
      return;
    }

    if (subTab === 'rox_card' && activeHunter) {
      if (cardMode === 'rox') {
        const firstW = roxSelectedWeapons[0] || activeWeapon;
        const html = buildRoxPermitHtml({
          settings,
          hunter: activeHunter,
          permitNumber: firstW ? `${firstW.permitSeries}-${firstW.permitNumber}` : '',
          issuedDate: firstW?.issuedDate || today,
          expiryDate: firstW?.expiryDate || today,
          weapons: roxSelectedWeapons,
        });
        saveGeneratedDoc('ROX ruxsatnoma blanki', `ROX_Ruxsatnoma_${today}.doc`, html, activeHunter.id);
      } else if (activeWeapon) {
        const html = buildQurolCardHtml({
          settings,
          hunter: activeHunter,
          weapon: activeWeapon,
          issuerCode,
        });
        saveGeneratedDoc('QUROL-A+K kartochka', `QUROL_AK_${activeWeapon.serialNumber || today}.doc`, html, activeHunter.id);
      }
      return;
    }

    if (subTab === 'ballistika') {
      const targetHunterId = balUseRegistered && activeHunter ? activeHunter.id : undefined;
      if (balMode === 'qaror') {
        const html = buildBallistikaQarorHtml({
          settings,
          docDate: balDate,
          inspectorLine: balInspectorLine,
          inspectorName: balInspectorName,
          registryBook: balRegistryBook,
          regDate: balRegDate,
          regNumber: balRegNumber || '____',
          citizenName: effectiveBalName,
          citizenAddress: effectiveBalAddress,
          eventName: balEventName,
          incidentDate: balIncidentDate,
          incidentTime: balIncidentTime,
          circumstanceText: balCircumstance,
          itemDescription: balItemDesc,
          expertiseType: balExpertiseType,
          includeCoverLetter: balIncludeCover,
        });
        saveGeneratedDoc('Ballistika qarori', `Qaror_${balExpertiseType}_${balDate}.doc`, html, targetHunterId);
      } else {
        const html = buildBildirgiHtml({
          settings,
          docDate: balDate,
          investigatorTitle: bilInvestigatorTitle,
          investigatorName: bilInvestigatorName || '________________',
          citizenName: effectiveBalName,
          citizenAddress: effectiveBalAddress,
          eventName: balEventName,
          itemDescription: balItemDesc,
          senderTitle: balInspectorLine,
          senderName: balInspectorName,
          republicCheckNote: bilRepublicNote.trim() || undefined,
        });
        saveGeneratedDoc('Bildirgi va javob xati', `Bildirgi_${balDate}.doc`, html, targetHunterId);
      }
    }
  };

  const handleDownloadNewWeaponDoc = () => {
    if (!activeHunter) return;
    let html = '';
    let downloadName = '';
    if (newWeaponMode === 'viloyat_xat') {
      html = buildRegionRegistrationLetterHtml({
        settings,
        hunter: activeHunter,
        weapon: activeWeapon,
        recipientTitle: regRecipientInfo.title,
        recipientHead: regRecipientInfo.head,
        refNumber: regRefNumber,
        docDate: regDate,
        shopOrOrigin: regShop,
        invoiceInfo: regInvoice,
        purchasePermitInfo: regPurchasePermit,
        feeSummaryLine: regFeeSummaryLine,
        attachments: regAttachmentsList,
        executorLine: malExecutor,
        extraNotes: regExtraNotes,
      });
      downloadName = `Viloyat_xat_${regDate}.doc`;
    } else if (activeWeapon) {
      html = buildNewWeaponPackageHtml({
        settings,
        hunter: activeHunter,
        weapon: activeWeapon,
        docDate: regDate,
        refNumber: regRefNumber,
        shopOrOrigin: regShop,
        invoiceInfo: regInvoice,
        purchasePermitInfo: regPurchasePermit,
        issuerCode,
        feeAmount: regFeeAmount,
        feeSummaryLine: regFeeSummaryLine,
        attachments: regAttachmentsList,
        executorLine: malExecutor,
        extraNotes: regExtraNotes,
      });
      downloadName = `Yangi_qurol_paketi_${regDate}.doc`;
    } else {
      setSaveError('To‘liq paket shakllantirish uchun avval ovchi profiliga qurol qo‘shing.');
      return;
    }
    const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: DocSubTab; label: string; icon: typeof FileText }> = [
    { id: 'arizalar', label: 'Arizalar (11 tur)', icon: FileText },
    { id: 'yangi_qurol', label: 'Yangi qurol / Viloyat xati', icon: Send },
    { id: 'malumotnoma', label: 'Ma’lumotnoma (staj)', icon: FileBadge2 },
    { id: 'dalolatnoma', label: 'Dalolatnoma / Ogohlantirish', icon: ClipboardCheck },
    { id: 'rox_card', label: 'ROX va QUROL-A+K', icon: CreditCard },
    { id: 'ballistika', label: 'Ballistika / Bildirgi', icon: Scale },
  ];

  const requiresHunter = subTab !== 'ballistika';

  const shortApplicantName = activeHunter ? getShortInitials(activeHunter.fullName) : '';
  const nameParts = activeHunter ? splitFullName(activeHunter.fullName) : { surname: '', firstName: '', patronymic: '' };

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap gap-1 no-print">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setSaveMessage('');
                setSaveError('');
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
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

      {requiresHunter && hunters.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          Ushbu hujjatni shakllantirish uchun avval kamida bitta ovchini qo‘shing.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
            {/* Hunter selector (when relevant) */}
            {(requiresHunter || balUseRegistered) && activeHunter && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200">
                <div className={activeHunter.weapons.length > 0 ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ovchi</label>
                  <select
                    value={activeHunter.id}
                    onChange={(e) => setSelectedHunterId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                  >
                    {hunters.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                {activeHunter.weapons.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Qurol</label>
                    <select
                      value={selectedWeaponId}
                      onChange={(e) => setSelectedWeaponId(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                    >
                      {activeHunter.weapons.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.model} ({w.serialNumber})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* ARIZALAR CONTROLS */}
            {subTab === 'arizalar' && (
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ariza turi</label>
                  <select
                    value={appTemplateId}
                    onChange={(e) => setAppTemplateId(e.target.value as AppTemplateId)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                  >
                    {APP_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Qabul qiluvchi</label>
                    <select
                      value={appRecipient}
                      onChange={(e) => setAppRecipient(e.target.value as RecipientPreset)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                    >
                      <option value="city">Shahar / Tuman IIB</option>
                      <option value="region">Viloyat IIB JTSB</option>
                      <option value="ministry">IIV JXD (Vazirlik)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Ariza sanasi</label>
                    <input
                      type="date"
                      value={appDate}
                      onChange={(e) => setAppDate(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs tabular-nums focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                {appTemplateId === 'register_bought' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Sotib olingan do‘kon / joy</label>
                    <input
                      type="text"
                      value={shopOrOrigin}
                      onChange={(e) => setShopOrOrigin(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                    />
                  </div>
                )}

                {appTemplateId === 'inherit_collecting' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Marhum egasining F.I.Sh</label>
                    <input
                      type="text"
                      value={deceasedName}
                      onChange={(e) => setDeceasedName(e.target.value)}
                      placeholder="Masalan: Aliyev Vali..."
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                    />
                  </div>
                )}

                {appTemplateId === 'blank_warning' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Ariza matni</label>
                    <textarea
                      rows={4}
                      value={customBody}
                      onChange={(e) => setCustomBody(e.target.value)}
                      placeholder="Ushbu ariza orqali shuni yozib ma’lum qilamanki..."
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                    />
                  </div>
                )}

                {activeTemplate.feeIds.length > 0 && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700">
                        Avtomatik BHM yig‘imi ({formatSom(bhm)})
                      </span>
                      <select
                        value={feeModeOverride}
                        onChange={(e) => setFeeModeOverride(e.target.value as FeeActionMode)}
                        className="px-2 py-1 border border-slate-300 rounded text-[11px] bg-white"
                      >
                        <option value="new">Yangi / 100%</option>
                        <option value="extend">Uzaytirish / 100%</option>
                        <option value="reissue_or_duplicate">Qayta / Dublikat (50%)</option>
                      </select>
                    </div>
                    <div className="text-xs font-mono tabular-nums font-semibold text-teal-800">
                      {computedAppFee.summaryLine}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={includeChecklist}
                      onChange={(e) => setIncludeChecklist(e.target.checked)}
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    5 bandli hujjatlar ro‘yxatini qo‘shish
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={includeWarningFooter}
                      onChange={(e) => setIncludeWarningFooter(e.target.checked)}
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    Pastki qismiga rasmiy ogohlantirish blokini qo‘shish
                  </label>
                </div>
              </div>
            )}

            {/* YANGI QUROL / VILOYAT XATI CONTROLS */}
            {subTab === 'yangi_qurol' && (
              <div className="space-y-3">
                <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setNewWeaponMode('viloyat_xat')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md ${newWeaponMode === 'viloyat_xat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    Viloyatga yo‘llanma xat
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewWeaponMode('toliq_paket')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md ${newWeaponMode === 'toliq_paket' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    To‘liq paket (6 hujjat)
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Qabul qiluvchi</label>
                    <select
                      value={regRecipient}
                      onChange={(e) => setRegRecipient(e.target.value as RecipientPreset)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                    >
                      <option value="region">Viloyat IIB JTSB</option>
                      <option value="ministry">IIV JXD (Vazirlik)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Chiqish raqami (15/...)</label>
                    <input
                      type="text"
                      value={regRefNumber}
                      onChange={(e) => setRegRefNumber(e.target.value)}
                      placeholder="145"
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Hujjat sanasi</label>
                    <input
                      type="date"
                      value={regDate}
                      onChange={(e) => setRegDate(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs tabular-nums focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Bergan IIB kodi</label>
                    <input
                      type="text"
                      value={issuerCode}
                      onChange={(e) => setIssuerCode(e.target.value)}
                      placeholder="A-1"
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sotib olingan do‘kon / manba</label>
                  <input
                    type="text"
                    value={regShop}
                    onChange={(e) => setRegShop(e.target.value)}
                    placeholder="Masalan: Navoiy shahar «Ovchi» do‘konidan"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Hisob-faktura / chek №</label>
                    <input
                      type="text"
                      value={regInvoice}
                      onChange={(e) => setRegInvoice(e.target.value)}
                      placeholder="Chek № 114, 10.12.2026"
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Sotib olish ruxsatnomasi №</label>
                    <input
                      type="text"
                      value={regPurchasePermit}
                      onChange={(e) => setRegPurchasePermit(e.target.value)}
                      placeholder="L-2026-0084"
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-lg text-xs">
                  <div className="text-teal-800">Avtomatik davlat yig‘imi (BHM: {formatSom(bhm)}):</div>
                  <div className="font-mono font-semibold text-teal-950 mt-0.5 tabular-nums">{regFeeSummaryLine}</div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Ilova qilinadigan hujjatlar (har biri yangi qatordan)
                  </label>
                  <textarea
                    rows={5}
                    value={regAttachmentsText}
                    onChange={(e) => setRegAttachmentsText(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-[11px] leading-relaxed focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Qo‘shimcha izoh (ixtiyoriy)</label>
                  <input
                    type="text"
                    value={regExtraNotes}
                    onChange={(e) => setRegExtraNotes(e.target.value)}
                    placeholder="Masalan: ballistik tekshiruv xulosasi ilova qilinadi"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ijrochi (lavozim, tel.)</label>
                  <input
                    type="text"
                    value={malExecutor}
                    onChange={(e) => setMalExecutor(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
            )}

            {/* MA'LUMOTNOMA CONTROLS */}
            {subTab === 'malumotnoma' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Yo‘llanadigan rahbar</label>
                    <select
                      value={malRecipient}
                      onChange={(e) => setMalRecipient(e.target.value as RecipientPreset)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-teal-700"
                    >
                      <option value="ministry">IIV JXD (Vazirlik)</option>
                      <option value="region">Viloyat IIB JTSB</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Chiqish raqami (15/...)</label>
                    <input
                      type="text"
                      value={malRefNumber}
                      onChange={(e) => setMalRefNumber(e.target.value)}
                      placeholder="142"
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Egalik boshlangan sana</label>
                    <input
                      type="date"
                      value={malStartDate}
                      onChange={(e) => setMalStartDate(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs tabular-nums focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Ma’lumotnoma sanasi</label>
                    <input
                      type="date"
                      value={malDate}
                      onChange={(e) => setMalDate(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs tabular-nums focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
                <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-lg">
                  <div className="text-[11px] text-teal-800">Avtomatik hisoblangan qurol staji:</div>
                  <div className="text-xs font-semibold text-teal-950 mt-0.5 tabular-nums">
                    {tenure.formattedText}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Sud / probatsiya bo‘yicha qo‘shimcha izoh (ixtiyoriy)
                  </label>
                  <textarea
                    rows={3}
                    value={malPriorNotes}
                    onChange={(e) => setMalPriorNotes(e.target.value)}
                    placeholder="Bo‘sh qoldirilsa, standart toza tekshiruv matni chiqadi"
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ijrochi (lavozim, F.I.Sh, tel.)</label>
                  <input
                    type="text"
                    value={malExecutor}
                    onChange={(e) => setMalExecutor(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
            )}

            {/* DALOLATNOMA / OGOHLANTIRISH CONTROLS */}
            {subTab === 'dalolatnoma' && (
              <div className="space-y-3">
                <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setDalMode('dalolatnoma')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md ${dalMode === 'dalolatnoma' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    DALOLATNOMA
                  </button>
                  <button
                    type="button"
                    onClick={() => setDalMode('ogohlantirish')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md ${dalMode === 'ogohlantirish' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    OGOHLANTIRISH (x2)
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sana</label>
                  <input
                    type="date"
                    value={dalDate}
                    onChange={(e) => setDalDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs tabular-nums focus:outline-none focus:border-teal-700"
                  />
                </div>

                {dalMode === 'dalolatnoma' && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Tekshiruvchi xodim</label>
                      <input
                        type="text"
                        value={dalInspector}
                        onChange={(e) => setDalInspector(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Qatnashuvchilar</label>
                      <input
                        type="text"
                        value={dalParticipants}
                        onChange={(e) => setDalParticipants(e.target.value)}
                        placeholder="Xolislar yoki profilaktika inspektori"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Deraza panjarasi</label>
                        <input type="text" value={windowBars} onChange={(e) => setWindowBars(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Eshik mustahkamligi</label>
                        <input type="text" value={doorStrength} onChange={(e) => setDoorStrength(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Devor / pol</label>
                        <input type="text" value={wallFloorStrength} onChange={(e) => setWallFloorStrength(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Tashvishgoh / qo‘riqlash</label>
                        <input type="text" value={alarmConnected} onChange={(e) => setAlarmConnected(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Seyf holati</label>
                      <input type="text" value={safeStorage} onChange={(e) => setSafeStorage(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Hujjatlar holati</label>
                      <input type="text" value={docsStatus} onChange={(e) => setDocsStatus(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                    </div>

                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-700">Aniqlangan kamchiliklar</span>
                        <button
                          type="button"
                          onClick={() => setDefects((p) => [...p, { issue: '', suggestion: '', deadline: '' }])}
                          className="inline-flex items-center gap-1 text-xs text-teal-700 hover:underline"
                        >
                          <Plus className="w-3.5 h-3.5" /> Qo‘shish
                        </button>
                      </div>
                      {defects.map((d, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                          <input
                            type="text"
                            placeholder="Kamchilik"
                            value={d.issue}
                            onChange={(e) => setDefects((p) => p.map((x, i) => (i === idx ? { ...x, issue: e.target.value } : x)))}
                            className="col-span-5 px-2 py-1 border border-slate-300 rounded text-[11px]"
                          />
                          <input
                            type="text"
                            placeholder="Taklif"
                            value={d.suggestion}
                            onChange={(e) => setDefects((p) => p.map((x, i) => (i === idx ? { ...x, suggestion: e.target.value } : x)))}
                            className="col-span-4 px-2 py-1 border border-slate-300 rounded text-[11px]"
                          />
                          <input
                            type="text"
                            placeholder="Muddat"
                            value={d.deadline}
                            onChange={(e) => setDefects((p) => p.map((x, i) => (i === idx ? { ...x, deadline: e.target.value } : x)))}
                            className="col-span-2 px-1.5 py-1 border border-slate-300 rounded text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => setDefects((p) => p.filter((_, i) => i !== idx))}
                            className="col-span-1 text-slate-400 hover:text-red-600 flex justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Oldingi tekshiruv natijasi</label>
                      <input type="text" value={previousResult} onChange={(e) => setPreviousResult(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Tekshiruv qarori</label>
                      <input type="text" value={dalDecision} onChange={(e) => setDalDecision(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ROX / QUROL-A+K CONTROLS */}
            {subTab === 'rox_card' && activeHunter && (
              <div className="space-y-3.5">
                <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCardMode('rox')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md ${cardMode === 'rox' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    ROX ruxsatnoma
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardMode('qurol')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md ${cardMode === 'qurol' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    QUROL-A+K kartochka
                  </button>
                </div>

                {cardMode === 'rox' ? (
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-slate-700">
                      Blankga kiritiladigan qurollar (maks. 2 ta):
                    </div>
                    {activeHunter.weapons.map((w) => {
                      const checked = roxWeaponIds.includes(w.id);
                      return (
                        <label
                          key={w.id}
                          className="flex items-center gap-2 p-2.5 border border-slate-200 rounded-lg text-xs cursor-pointer hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setRoxWeaponIds((prev) => [...prev, w.id].slice(-2));
                              } else {
                                setRoxWeaponIds((prev) => prev.filter((id) => id !== w.id));
                              }
                            }}
                          />
                          <span>
                            <strong>{w.model}</strong> ({w.caliber} · {w.serialNumber})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Bergan IIB kodi</label>
                    <input
                      type="text"
                      value={issuerCode}
                      onChange={(e) => setIssuerCode(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-teal-700"
                    />
                    <p className="text-[11px] text-slate-500 mt-2">
                      QUROL-A+K axborot-qidiruv kartochkasi to‘liq lotin alifbosida tanlangan qurol bo‘yicha avtomatik to‘ldiriladi.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* BALLISTIKA / BILDIRGI CONTROLS */}
            {subTab === 'ballistika' && (
              <div className="space-y-3">
                <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setBalMode('qaror')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md ${balMode === 'qaror' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    QAROR (ekspertiza)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBalMode('bildirgi')}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md ${balMode === 'bildirgi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                  >
                    BILDIRGI + javob
                  </button>
                </div>

                {hunters.length > 0 && (
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={balUseRegistered}
                      onChange={(e) => setBalUseRegistered(e.target.checked)}
                    />
                    Reyestrdagi ovchi ma’lumotidan foydalanish
                  </label>
                )}

                {!balUseRegistered && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Fuqaro F.I.Sh (topshirgan shaxs)</label>
                      <input
                        type="text"
                        value={balCitizenName}
                        onChange={(e) => setBalCitizenName(e.target.value)}
                        placeholder="Masalan: Aliyev Vali Karimovich"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Yashash manzili</label>
                      <input
                        type="text"
                        value={balCitizenAddress}
                        onChange={(e) => setBalCitizenAddress(e.target.value)}
                        placeholder="Viloyat, shahar/tuman, manzil"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Qurol / buyum tavsifi</label>
                  <input
                    type="text"
                    value={balItemDesc}
                    onChange={(e) => setBalItemDesc(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Hujjat sanasi</label>
                    <input type="date" value={balDate} onChange={(e) => setBalDate(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tadbir nomi</label>
                    <input type="text" value={balEventName} onChange={(e) => setBalEventName(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                  </div>
                </div>

                {balMode === 'qaror' ? (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Ekspertiza turi</label>
                        <select
                          value={balExpertiseType}
                          onChange={(e) => setBalExpertiseType(e.target.value as 'ballistika' | 'electroshock')}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          <option value="ballistika">Ballistika</option>
                          <option value="electroshock">Elektr ta’sirli qurol</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Qayd raqami</label>
                        <input type="text" value={balRegNumber} onChange={(e) => setBalRegNumber(e.target.value)} placeholder="1234" className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-mono" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Qayd kitobi</label>
                        <input type="text" value={balRegistryBook} onChange={(e) => setBalRegistryBook(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Qayd sanasi</label>
                        <input type="date" value={balRegDate} onChange={(e) => setBalRegDate(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs tabular-nums" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Voqea sanasi</label>
                        <input type="date" value={balIncidentDate} onChange={(e) => setBalIncidentDate(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs tabular-nums" />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Voqea vaqti</label>
                        <input type="text" value={balIncidentTime} onChange={(e) => setBalIncidentTime(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs font-mono" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Holat tavsifi</label>
                      <textarea rows={2} value={balCircumstance} onChange={(e) => setBalCircumstance(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Mas’ul xodim (F.I.Sh)</label>
                      <input type="text" value={balInspectorName} onChange={(e) => setBalInspectorName(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                      <input type="checkbox" checked={balIncludeCover} onChange={(e) => setBalIncludeCover(e.target.checked)} />
                      2 nusxali «Kuzatuv xati»ni ilova qilish
                    </label>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Tergovchi lavozimi</label>
                        <input type="text" value={bilInvestigatorTitle} onChange={(e) => setBilInvestigatorTitle(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Tergovchi F.I.Sh</label>
                        <input type="text" value={bilInvestigatorName} onChange={(e) => setBilInvestigatorName(e.target.value)} placeholder="I.I.Ivanovga" className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">Respublika «Qurol» bazasi izohi</label>
                      <textarea rows={2} value={bilRepublicNote} onChange={(e) => setBilRepublicNote(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg text-xs" />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Action buttons */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveCurrent}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <FolderCheck className="w-4 h-4 shrink-0" />
                {saving
                  ? 'Saqlanmoqda...'
                  : requiresHunter || balUseRegistered
                    ? 'Papkaga saqlash (.doc)'
                    : 'Umumiy arxivga (.doc)'}
              </button>
              {subTab === 'yangi_qurol' && activeHunter && (
                <button
                  type="button"
                  onClick={handleDownloadNewWeaponDoc}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-4 h-4 shrink-0" />
                  Word yuklash
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4 shrink-0" />
                Chop etish
              </button>
            </div>
          </div>

          {/* Right Live Safe-JSX A4 Preview */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-10 shadow-xs text-slate-900 font-serif text-[13.5px] leading-relaxed print:border-0 print:shadow-none print:p-0">
            {/* ARIZALAR PREVIEW */}
            {subTab === 'arizalar' && activeHunter && (
              <div className="space-y-4">
                <div className="ml-[44%] space-y-2 text-[13px]">
                  <div className="font-bold">{appRecipientInfo.title}</div>
                  <div className="font-bold text-right">{appRecipientInfo.head}</div>
                  <div>
                    {activeHunter.region}, {activeHunter.district}, {activeHunter.address}da yashovchi fuqaro{' '}
                    {activeHunter.birthDate ? `${activeHunter.birthDate.slice(0, 4)} y.t. ` : ''}
                    <strong>{activeHunter.fullName}</strong> tomonidan
                    <div>Tel: {activeHunter.phone}</div>
                  </div>
                </div>

                <div className="text-center font-bold tracking-[0.22em] text-base py-4">A R I Z A</div>
                <p className="indent-8 text-justify">{appTextData.body}</p>
                {appTextData.second && <p className="indent-8 text-justify">{appTextData.second}</p>}

                {computedAppFee.summaryLine && (
                  <div className="p-3 border border-slate-400 bg-slate-50 text-xs font-sans">
                    <strong>Avtomatik hisoblangan davlat yig‘imi (BHM asosida): </strong>
                    {computedAppFee.summaryLine}
                  </div>
                )}

                <div className="flex items-center justify-between pt-8 text-sm">
                  <span>{formatUzbekDateQuoted(appDate)}</span>
                  <span>
                    ________________ &nbsp; <strong>{shortApplicantName}</strong>
                  </span>
                </div>

                {includeChecklist && (
                  <div className="pt-5 mt-6 border-t border-slate-300 text-xs">
                    <div className="font-bold mb-1.5">Ruxsatnoma olish uchun taqdim qilinadigan hujjatlar:</div>
                    <ol className="list-decimal pl-5 space-y-0.5">
                      {DEFAULT_CHECKLIST.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {includeWarningFooter && (
                  <div className="pt-5 mt-6 border-t border-slate-400 text-xs space-y-2">
                    <div className="text-center font-bold tracking-wider">RASMIY OGOHLANTIRISH</div>
                    <p className="indent-6 text-justify">
                      Menga {settings.departmentName} xodimlari tomonidan o‘zimga tegishli bo‘lgan ov qurolidan foydalanish,
                      olib yurish, saqlash qoidalariga rioya qilishim, birovga bermasligim, qarovsiz qoldirmasligim,
                      ovchilik badallarini o‘z vaqtida to‘lab borishim, temir seyfda saqlashim to‘g‘risida rasman ogohlantirildim.
                    </p>
                    <div className="flex justify-between pt-3">
                      <span>________________ (imzo)</span>
                      <strong>{activeHunter.fullName}</strong>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* YANGI QUROL / VILOYATGA RO'YXATGA OLISH XATI PREVIEW */}
            {subTab === 'yangi_qurol' && activeHunter && (
              <div className="space-y-4">
                {newWeaponMode === 'toliq_paket' && (
                  <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg text-xs font-sans text-teal-900 no-print">
                    <strong>To‘liq paket tarkibi (6 ta hujjat bitta Word faylda):</strong> 1) Ro‘yxatga olish arizasi ·
                    2) Viloyat IIBga yo‘llanma xat · 3) QUROL-A+K kartochka (2 nusxa) · 4) Seyf dalolatnomasi ·
                    5) Rasmiy ogohlantirish (2 nusxa) · 6) BHM davlat yig‘imlari hisob-kitobi. Quyida asosiy yo‘llanma xat ko‘rsatilgan.
                  </div>
                )}

                <div className="text-center space-y-0.5">
                  <div className="font-bold text-sm tracking-wide">{settings.ministryHeaderTop}</div>
                  <div className="font-bold text-xs uppercase">{settings.regionOfficeName}</div>
                  <div className="font-bold text-xs uppercase">{settings.cityOfficeName}</div>
                  <div className="text-[11px] text-slate-700">{settings.officeAddress}</div>
                </div>
                <div className="border-t-2 border-cyan-700 border-b-2 border-b-emerald-700 h-1.5" />

                <div className="flex justify-between text-xs pt-1">
                  <span>15/ {regRefNumber || '_______________'}</span>
                  <span>{formatUzbekDateQuoted(regDate)}</span>
                </div>

                <div className="ml-[46%] font-bold text-xs space-y-2 pt-2">
                  <div>{regRecipientInfo.title}</div>
                  <div className="text-right">{regRecipientInfo.head}</div>
                </div>

                <div className="text-center font-bold text-sm pt-2">
                  Yangi sotib olingan ov qurolini davlat ro‘yxatidan o‘tkazish haqida
                  <div>YO‘LLANMA XAT</div>
                </div>

                <p className="indent-8 text-justify text-[13px]">
                  {settings.cityOfficeName} tomonidan {activeHunter.region}, {activeHunter.district}, {activeHunter.address}da
                  yashovchi fuqaro <strong>{activeHunter.fullName}</strong> (JSHSHIR: {activeHunter.pinfl}, pasport:{' '}
                  {activeHunter.passportSeriesNumber}, tel: {activeHunter.phone}) tomonidan{' '}
                  {regShop || 'ovchilik do‘konidan'}
                  {regInvoice ? ` (${regInvoice})` : ''} qonuniy tartibda yangi sotib olingan quyidagi o‘qotar ov
                  qurolini davlat hisobiga qo‘yish hamda belgilangan tartibda ro‘yxatdan o‘tkazish uchun to‘plangan
                  hujjatlar yig‘majildi Sizga yuborilmoqda.
                </p>

                <table className="w-full border-collapse text-[11px] font-sans">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="border border-slate-500 p-1.5">Turi</th>
                      <th className="border border-slate-500 p-1.5">Rusumi</th>
                      <th className="border border-slate-500 p-1.5">Kalibri</th>
                      <th className="border border-slate-500 p-1.5">Stvol</th>
                      <th className="border border-slate-500 p-1.5">Yili</th>
                      <th className="border border-slate-500 p-1.5">Zavod №</th>
                      <th className="border border-slate-500 p-1.5">Davlati</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeWeapon ? (
                      <tr>
                        <td className="border border-slate-500 p-1.5 text-center">{activeWeapon.type}</td>
                        <td className="border border-slate-500 p-1.5 font-semibold">{activeWeapon.model}</td>
                        <td className="border border-slate-500 p-1.5 text-center">{activeWeapon.caliber}</td>
                        <td className="border border-slate-500 p-1.5 text-center">{activeWeapon.barrelCount || '1-stvolli'}</td>
                        <td className="border border-slate-500 p-1.5 text-center">{activeWeapon.manufactureYear || '—'}</td>
                        <td className="border border-slate-500 p-1.5 text-center font-mono font-semibold">{activeWeapon.serialNumber}</td>
                        <td className="border border-slate-500 p-1.5 text-center">{activeWeapon.manufacturerCountry || '—'}</td>
                      </tr>
                    ) : (
                      <tr>
                        <td colSpan={7} className="border border-slate-500 p-2 text-center text-slate-500">
                          Ovchi profiliga hali qurol kiritilmagan
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                <p className="indent-8 text-justify text-[12.5px]">
                  {regPurchasePermit && (
                    <>
                      Sotib olish ruxsatnomasi: <strong>{regPurchasePermit}</strong>.{' '}
                    </>
                  )}
                  Ovchilik guvohnomasi: <strong>{activeHunter.hunterCardNumber || '—'}</strong>. Tibbiy ma’lumotnoma (086/u):{' '}
                  <strong>{activeHunter.medicalCertNumber || '—'}</strong> (muddati: {activeHunter.medicalCertExpiry || '—'}).
                  Seyf tekshiruvi: <strong>{activeHunter.safeInspectionStatus}</strong> ({activeHunter.safeInspectionDate || '—'}).
                </p>

                <div className="p-2.5 border border-slate-400 bg-slate-50 text-xs font-sans">
                  <strong>Davlat yig‘imi (BHM asosida): </strong>
                  {regFeeSummaryLine}
                </div>

                {regExtraNotes.trim() && (
                  <p className="indent-8 text-justify text-[12.5px]">
                    <strong>Qo‘shimcha ma’lumot:</strong> {regExtraNotes.trim()}
                  </p>
                )}

                <p className="indent-8 text-justify text-[13px]">
                  Ushbu fuqaro bo‘yicha IIOlarida qoralovchi materiallar mavjud emas, ma’muriy va jinoiy javobgarlikka
                  tortilmagan, qurolni saqlash uchun talabga javob beradigan sharoitlar yaratilgan. Qurolni belgilangan
                  tartibda viloyat ro‘yxatidan o‘tkazib, ROX ruxsatnomasini rasmiylashtirishda amaliy yordam
                  berishingizni so‘rayman.
                </p>

                {regAttachmentsList.length > 0 && (
                  <div className="text-xs">
                    <div className="font-bold mb-1">Ilova qilinayotgan hujjatlar:</div>
                    <ol className="list-decimal pl-5 space-y-0.5">
                      {regAttachmentsList.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="flex justify-between items-end pt-8 font-bold text-sm">
                  <div>
                    <div>{settings.cityOfficeName} boshlig‘i</div>
                    <div>{settings.chiefRank}</div>
                  </div>
                  <div>{settings.chiefName}</div>
                </div>

                <div className="pt-4 text-[11px] font-bold">Ijrochi: {malExecutor}</div>
              </div>
            )}

            {/* MA'LUMOTNOMA PREVIEW */}
            {subTab === 'malumotnoma' && activeHunter && (
              <div className="space-y-4">
                <div className="text-center space-y-0.5">
                  <div className="font-bold text-sm tracking-wide">{settings.ministryHeaderTop}</div>
                  <div className="font-bold text-xs uppercase">{settings.regionOfficeName}</div>
                  <div className="font-bold text-xs uppercase">{settings.cityOfficeName}</div>
                  <div className="text-[11px] text-slate-700">{settings.officeAddress}</div>
                </div>
                <div className="border-t-2 border-cyan-700 border-b-2 border-b-emerald-700 h-1.5" />

                <div className="flex justify-between text-xs pt-1">
                  <span>15/ {malRefNumber || '_______________'}</span>
                  <span>{formatUzbekDateQuoted(malDate)}</span>
                </div>

                <div className="ml-[48%] font-bold text-xs space-y-2 pt-2">
                  <div>{malRecipientInfo.title}</div>
                  <div className="text-right">{malRecipientInfo.head}</div>
                </div>

                <div className="text-center font-bold tracking-[0.22em] text-base py-3">MA‘LUMOTNOMA</div>

                <p className="indent-8 text-justify">
                  {activeHunter.region}, {activeHunter.district}, {activeHunter.address}da yashovchi{' '}
                  {activeHunter.workplace ? `${activeHunter.workplace}da ishlovchi ` : ''}fuqaro{' '}
                  <strong>{activeHunter.fullName}</strong> o‘qotar ov quroli egasi sifatida ichki ishlar organlari
                  ro‘yxatiga olingan bo‘lib, silliq stvolli o‘qotar ov quroliga egalik qilish davri{' '}
                  {malStartDate ? formatUzbekDatePhrase(malStartDate) : '____-yil __-______'} kunidan hozirgi
                  kunga qadar <strong>{tenure.formattedText}</strong>ni tashkil etadi.
                </p>

                <div>
                  <div className="indent-8">Egaligidagi qurol ro‘yxati:</div>
                  <div className="pl-6 mt-1 space-y-0.5 text-[13px]">
                    {activeHunter.weapons.map((w) => (
                      <div key={w.id}>
                        <strong>{w.model}</strong>, {w.barrelCount || '1-stvolli'}, {w.caliber}, raqami: {w.serialNumber}
                      </div>
                    ))}
                  </div>
                </div>

                <p className="indent-8 text-justify">
                  IIOlarida qoralovchi materiallar, shu jumladan huquqni muhofaza qiluvchi organlarda fuqaroga nisbatan
                  ekstremistik faoliyatning, shuningdek shaxslarning hayoti va sog‘ligiga haqiqiy tahdid soluvchi
                  faoliyatning belgilari mavjud bo‘lgan g‘ayriqonuniy harakatlar to‘g‘risidagi ma’lumotlar mavjud emas.
                  Ma’muriy va jinoiy javobgarlikka tortilmagan.
                </p>
                {malPriorNotes.trim() && <p className="indent-8 text-justify">{malPriorNotes.trim()}</p>}
                <p className="indent-8">Yaqin qarindoshlari va qo‘shnilari tomonidan ham salbiy e’tiroz bildirilmagan.</p>

                <div className="flex justify-between items-end pt-10 font-bold text-sm">
                  <div>
                    <div>Bo‘lim boshlig‘i</div>
                    <div>{settings.chiefRank}</div>
                  </div>
                  <div>{settings.chiefName}</div>
                </div>

                <div className="pt-8 text-[11px] font-bold">Ijrochi: {malExecutor}</div>
              </div>
            )}

            {/* DALOLATNOMA / OGOHLANTIRISH PREVIEW */}
            {subTab === 'dalolatnoma' && activeHunter && (
              dalMode === 'dalolatnoma' ? (
                <div className="space-y-3 text-[12.5px]">
                  <div className="text-center font-bold tracking-[0.16em] text-base">DALOLATNOMA</div>
                  <div className="text-center text-xs">{settings.departmentName} nazorat-litsenziyalash tizimining tekshiruvi.</div>
                  <div className="flex justify-between pt-2">
                    <span>{formatUzbekDateQuoted(dalDate)}</span>
                    <span>{settings.cityName}</span>
                  </div>
                  <p>Men (biz): <strong>{dalInspector}</strong></p>
                  <p>Tekshiruvda qatnashuvchilar: {dalParticipants || '_________________________________'}</p>
                  <p>
                    Tekshiruvdagi shaxs: <strong>{activeHunter.fullName}</strong>, {activeHunter.region}, {activeHunter.district}, {activeHunter.address}
                  </p>
                  <p>
                    1. Saqlashda mavjud qurol:{' '}
                    <strong>{activeHunter.weapons.map((w) => `${w.model} (${w.caliber}, raqami: ${w.serialNumber})`).join('; ')}</strong>
                  </p>
                  <p>
                    2. Ruxsatnoma raqami: <strong>{activeWeapon ? `${activeWeapon.permitSeries} ${activeWeapon.permitNumber}` : '—'}</strong>{' '}
                    ({activeWeapon?.issuedDate || '—'} — {activeWeapon?.expiryDate || '—'})
                  </p>
                  <p>
                    3. Saqlash sharoiti: panjara — <strong>{windowBars}</strong>; eshik — <strong>{doorStrength}</strong>;
                    devor/pol — <strong>{wallFloorStrength}</strong>; tashvishgoh — <strong>{alarmConnected}</strong>;
                    seyf — <strong>{safeStorage}</strong>.
                  </p>
                  <p>4. Hujjatlar holati: {docsStatus}</p>
                  <div>
                    <div className="font-bold mb-1">5. Saqlashda yo‘l qo‘yilgan kamchiliklar:</div>
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50">
                          <th className="border border-slate-500 p-1.5">T/r</th>
                          <th className="border border-slate-500 p-1.5 text-left">Kamchiliklar</th>
                          <th className="border border-slate-500 p-1.5 text-left">Takliflar</th>
                          <th className="border border-slate-500 p-1.5">Muddat</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from({ length: Math.max(3, defects.length) }).map((_, i) => (
                          <tr key={i}>
                            <td className="border border-slate-500 p-1.5 text-center">{i + 1}</td>
                            <td className="border border-slate-500 p-1.5">{defects[i]?.issue || ''}</td>
                            <td className="border border-slate-500 p-1.5">{defects[i]?.suggestion || ''}</td>
                            <td className="border border-slate-500 p-1.5">{defects[i]?.deadline || ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p>6. Oldingi tekshiruv natijasi: {previousResult}</p>
                  <p>7. Tekshiruv qarori: {dalDecision}</p>
                  <div className="pt-4">Dalolatnoma nusxasini oldim: ________________ / {activeHunter.fullName} /</div>
                </div>
              ) : (
                <div className="space-y-6">
                  {[1, 2].map((copy) => (
                    <div key={copy} className="pb-6 border-b border-dashed border-slate-400 last:border-b-0 space-y-3 text-[12.5px]">
                      <div className="text-center font-bold tracking-wider text-sm">RASMIY OGOHLANTIRISH</div>
                      <p className="indent-8 text-justify">
                        Menga {settings.departmentName} xodimlari tomonidan o‘zimga tegishli bo‘lgan ov qurolidan foydalanish,
                        olib yurish, saqlash qoidalariga rioya qilishim, birovga bermasligim, qarovsiz qoldirmasligim,
                        ovchilik badallarini o‘z vaqtida to‘lab borishim, temir seyfda saqlashim hamda{' '}
                        <strong>O‘zbekiston Respublikasi Vazirlar Mahkamasining 2021-yil 810-sonli Qarori</strong> va{' '}
                        <strong>2022-yil 31-maydagi «Qurol» to‘g‘risidagi Qonuniga</strong> amal qilishim to‘g‘risida
                        rasman ogohlantirildim. ____________ (imzo)
                      </p>
                      <div className="flex justify-between pt-4 text-center">
                        <div>___________________<div className="text-[10px]">(imzo)</div></div>
                        <div><strong>{activeHunter.fullName}</strong><div className="text-[10px]">(F.I.Sh)</div></div>
                      </div>
                      <div className="text-right text-xs">{formatUzbekDateQuoted(dalDate)}</div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* ROX & QUROL-A+K PREVIEW */}
            {subTab === 'rox_card' && activeHunter && (
              cardMode === 'rox' ? (
                <div className="space-y-5 font-sans">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="border-2 border-slate-900 p-3 text-[11px] space-y-2">
                      <div className="text-center font-bold underline">{settings.cityOfficeName}</div>
                      <div className="text-center text-[10px] font-medium">
                        Fuqaroviy silliq stvolli ov qurolini saqlash va olib yurishga doir
                      </div>
                      <div className="text-center font-bold text-xs">RUXSATNOMA</div>
                      <div className="flex gap-2.5">
                        <div className="w-14 h-18 border border-slate-700 flex items-center justify-center text-[9px] text-slate-500 shrink-0">
                          3×4
                        </div>
                        <div className="space-y-1">
                          <div>Berildi: <strong className="underline">{activeHunter.fullName}</strong></div>
                          <div>Manzil: {activeHunter.address}</div>
                        </div>
                      </div>
                      <div className="font-semibold">
                        Raqami: {roxSelectedWeapons[0] ? `${roxSelectedWeapons[0].permitSeries}-${roxSelectedWeapons[0].permitNumber}` : '—'}
                      </div>
                      <div>Berilgan: {formatUzbekDateQuoted(roxSelectedWeapons[0]?.issuedDate || today)}</div>
                    </div>

                    <div className="border-2 border-slate-900 p-3 text-[10.5px] space-y-2">
                      <table className="w-full border-collapse text-[9.5px]">
                        <thead>
                          <tr>
                            <th className="border border-slate-800 p-1">T/r</th>
                            <th className="border border-slate-800 p-1">Model</th>
                            <th className="border border-slate-800 p-1">Kalibr</th>
                            <th className="border border-slate-800 p-1">Yil</th>
                            <th className="border border-slate-800 p-1">Raqam</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[0, 1].map((idx) => {
                            const w = roxSelectedWeapons[idx];
                            return (
                              <tr key={idx}>
                                <td className="border border-slate-800 p-1 text-center">{idx + 1}</td>
                                <td className="border border-slate-800 p-1">{w?.model || ''}</td>
                                <td className="border border-slate-800 p-1 text-center">{w?.caliber || ''}</td>
                                <td className="border border-slate-800 p-1 text-center">{w?.manufactureYear || ''}</td>
                                <td className="border border-slate-800 p-1 text-center">{w?.serialNumber || ''}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <p className="text-[9.5px] leading-snug">
                        Ruxsatnoma egasi ko‘rsatilgan qurol va uning o‘q-dorilarini saqlash va O‘zR hududi bo‘ylab olib yurish huquqiga ega.
                      </p>
                      <div className="font-semibold">
                        Amal qilish: {formatUzbekDateQuoted(roxSelectedWeapons[0]?.expiryDate || today)} gacha
                      </div>
                      <div>Boshliq ________ <strong>{settings.chiefName}</strong></div>
                    </div>
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    Word (.doc) faylida pastki qismida 6 ta uzaytirish varaqchasi bilan birga shakllantiriladi.
                  </div>
                </div>
              ) : activeWeapon ? (
                <div className="space-y-4 font-sans text-[11px]">
                  <div className="text-right font-mono text-[10px]">(((111999;</div>
                  <div className="border-2 border-slate-900">
                    <div className="bg-slate-100 px-3 py-1 font-bold text-[10px] border-b border-slate-900">
                      AXBOROT-QIDIRUV KARTOCHKASI (QUROL-A+K)
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-slate-800">
                      <div className="p-2 border-b border-slate-800"><strong>FAMILIYA:</strong> {nameParts.surname.toUpperCase()}</div>
                      <div className="p-2 border-b border-slate-800"><strong>ISMI / SHARIFI:</strong> {nameParts.firstName.toUpperCase()} {nameParts.patronymic.toUpperCase()}</div>
                      <div className="p-2 border-b border-slate-800"><strong>TUG‘ILGAN KUNI:</strong> {activeHunter.birthDate}</div>
                      <div className="p-2 border-b border-slate-800"><strong>PASPORT:</strong> {activeHunter.passportSeriesNumber}</div>
                      <div className="p-2 border-b border-slate-800 col-span-2"><strong>MANZILI:</strong> {activeHunter.region}, {activeHunter.district}, {activeHunter.address}</div>
                      <div className="p-2 border-b border-slate-800"><strong>RUSUMI:</strong> {activeWeapon.model} ({activeWeapon.manufacturerCountry || 'ROSSIYA'})</div>
                      <div className="p-2 border-b border-slate-800"><strong>RAQAM / KALIBR:</strong> {activeWeapon.serialNumber} · {activeWeapon.caliber}</div>
                      <div className="p-2 border-b border-slate-800"><strong>KODLAR:</strong> 17:{activeWeapon.manufacturerOrigin || '1'} · 18:{activeWeapon.weaponPurposeCode || '3'} · 19:{activeWeapon.ownershipRightCode || '4'}</div>
                      <div className="p-2 border-b border-slate-800"><strong>BERGAN IIB:</strong> {issuerCode}</div>
                      <div className="p-2 col-span-2 flex justify-between">
                        <span>To‘ldirdi: <strong>{settings.inspectorRankTitle}</strong></span>
                        <span>Boshliq: <strong>{settings.chiefName}</strong></span>
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] font-medium text-slate-600">
                    Word (.doc) faylida 2 nusxada to‘liq lotin alifbosida saqlanadi.
                  </div>
                  <div className="text-right font-mono text-[10px]">)))</div>
                </div>
              ) : null
            )}

            {/* BALLISTIKA / BILDIRGI PREVIEW */}
            {subTab === 'ballistika' && (
              balMode === 'qaror' ? (
                <div className="space-y-3 text-[12.5px]">
                  <div className="ml-[52%] text-center font-bold text-xs space-y-0.5">
                    <div>«T A S D I Q L A Y M A N»</div>
                    <div>{settings.cityOfficeName} boshlig‘i</div>
                    <div>{settings.chiefRank} {settings.chiefName}</div>
                    <div>{balDate.slice(0, 4)} yil «___» _________</div>
                  </div>
                  <div className="text-center font-bold tracking-[0.18em] text-base pt-2">Q A R O R</div>
                  <div className="text-center font-bold text-xs">
                    {balExpertiseType === 'electroshock'
                      ? '«Elektr ta’sirli qurollar ekspertizasini tayinlash to‘g‘risida»'
                      : 'Ballistika ekspertizasini tayinlash to‘g‘risida'}
                  </div>
                  <div className="flex justify-between text-xs pt-1">
                    <span>{formatUzbekDateQuoted(balDate)}</span>
                    <span>{settings.cityName}</span>
                  </div>
                  <p className="indent-8 text-justify">
                    Men, {balInspectorLine}, navbatchilik qismidagi {balRegistryBook}ga {formatUzbekDatePhrase(balRegDate)} kuni {balRegNumber || '____'}-raqam bilan qayd etilgan bildirgi asosida fuqaro {effectiveBalName}ga nisbatan to‘plangan hujjatlar bilan tanishib chiqib,
                  </p>
                  <div className="text-center font-bold tracking-widest text-xs">A N I Q L A D I M:</div>
                  <p className="indent-8 text-justify">
                    «{balEventName}» profilaktik tadbirlari davomida {formatUzbekDatePhrase(balIncidentDate)} kuni soat taxminan {balIncidentTime}larda {effectiveBalAddress}da yashovchi fuqaro {effectiveBalName} {balCircumstance} <strong>{balItemDesc}</strong> xolislar ishtirokida hujjatlashtirilib olingan.
                  </p>
                  <div className="text-center font-bold tracking-widest text-xs">Q A R O R &nbsp; Q I L D I M:</div>
                  <p className="indent-8 text-justify">
                    1. Ushbu holat yuzasidan {balExpertiseType === 'electroshock' ? 'elektr ta’sirli qurollar' : 'ballistika'} ekspertizasi tayinlansin ({settings.expertOfficeName} {settings.expertName}).
                  </p>
                  <p className="indent-8 text-justify">
                    2. Ekspert oldiga qurolning yaroqliligi, rusumi, ishlab chiqarilgan joyi/yili va qo‘llanilish maqsadi bo‘yicha savollar qo‘yilsin.
                  </p>
                  <p className="indent-8 text-justify">
                    3. Daliliy ashyo ({balItemDesc}) muhrlangan holda ekspert ixtiyoriga yuborilsin.
                  </p>
                  {balIncludeCover && (
                    <div className="text-[11px] font-sans text-teal-800 pt-2 border-t border-slate-200">
                      Word (.doc) faylida 2-sahifada 2 nusxali «Kuzatuv xati» bilan birga saqlanadi.
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4 text-[12.5px]">
                  <div className="ml-[52%] font-bold text-xs space-y-1">
                    <div>{settings.cityOfficeName} boshlig‘i</div>
                    <div>{settings.chiefRank}</div>
                    <div className="text-right">{settings.chiefName}ga</div>
                  </div>
                  <div className="text-center font-bold tracking-[0.2em] text-base">B I L D I R G I</div>
                  <p className="indent-8 text-justify">
                    «{balEventName}» tadbiri davomida {effectiveBalAddress}da yashovchi fuqaro <strong>{effectiveBalName}</strong> tomonidan hujjatsiz <strong>{balItemDesc}</strong> ixtiyoriy topshirilganligi sababli, tezkor ma’lumotlar bo‘limi bazasida ro‘yxatga olingan yoki yo‘qotilgan qurollar orasida turish-turmasligi to‘g‘risida ma’lumot olishga ruxsat berishingizni so‘rayman.
                  </p>
                  <div className="border-t border-dashed border-slate-400 pt-4 text-xs text-slate-600 font-sans">
                    2-sahifada tergovchiga (<strong>{bilInvestigatorTitle} {bilInvestigatorName || '___'}</strong>) javob xati ham birga saqlanadi.
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
