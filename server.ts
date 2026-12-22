import express, { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ApplicationFormPayload,
  AuditLogEntry,
  HunterRecord,
  HunterWithFiles,
  RegistrySettings,
  ScanUploadedItem,
  VaultFileEntry,
  WeaponRecord,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const VAULT_ROOT = path.resolve(process.env.VAULT_DIR || path.join(__dirname, 'local_vault'));
const HUNTERS_DIR = path.join(VAULT_ROOT, 'ovchilar');
const REGISTRY_FILE = path.join(VAULT_ROOT, 'registry.json');
const AUTH_FILE = path.join(VAULT_ROOT, '.auth.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.doc',
  '.docx',
  '.txt',
]);

interface AuthStore {
  salt: string;
  hash: string;
  inspectorName: string;
  createdAt: string;
}

interface RegistryStore {
  hunters: HunterRecord[];
  auditLogs: AuditLogEntry[];
  settings: RegistrySettings;
}

function ensureVaultDirectories() {
  fs.mkdirSync(VAULT_ROOT, { recursive: true });
  fs.mkdirSync(HUNTERS_DIR, { recursive: true });
}

function safeResolveInside(baseDir: string, ...segments: string[]): string | null {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, ...segments);
  if (resolvedTarget === resolvedBase || resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return resolvedTarget;
  }
  return null;
}

function sanitizeFolderSlug(fullName: string, pinfl: string): string {
  const cleanName = fullName
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 40) || 'Ovchi';
  const cleanPinfl = pinfl.replace(/\D/g, '').slice(0, 14) || crypto.randomBytes(4).toString('hex');
  return `${cleanName}_${cleanPinfl}`;
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^\w.\-\s()‘’']/g, '_').trim();
  return base || `hujjat_${Date.now()}.txt`;
}

function hashPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasscode(passcode: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPasscode(passcode, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readAuthStore(): AuthStore | null {
  if (!fs.existsSync(AUTH_FILE)) return null;
  try {
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    return JSON.parse(raw) as AuthStore;
  } catch {
    return null;
  }
}

function createSessionToken(inspectorName: string): string {
  const payload = {
    inspectorName,
    exp: Date.now() + TOKEN_TTL_MS,
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): { inspectorName: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      inspectorName: string;
      exp: number;
    };
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return { inspectorName: decoded.inspectorName };
  } catch {
    return null;
  }
}

function addDaysISO(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function ensureHunterFolderStructure(hunter: HunterRecord): string {
  const folderPath = safeResolveInside(HUNTERS_DIR, hunter.folderName);
  if (!folderPath) {
    throw new Error('Yaroqsiz papka nomi');
  }
  const docsDir = path.join(folderPath, 'hujjatlar');
  const appsDir = path.join(folderPath, 'arizalar');
  fs.mkdirSync(folderPath, { recursive: true });
  fs.mkdirSync(docsDir, { recursive: true });
  fs.mkdirSync(appsDir, { recursive: true });

  const metaPath = path.join(folderPath, 'shaxsiy_malumotlar.json');
  fs.writeFileSync(metaPath, JSON.stringify(hunter, null, 2), 'utf8');
  return folderPath;
}

function listHunterFiles(folderName: string): VaultFileEntry[] {
  const folderPath = safeResolveInside(HUNTERS_DIR, folderName);
  if (!folderPath || !fs.existsSync(folderPath)) return [];

  const entries: VaultFileEntry[] = [];
  const categories: Array<{ dir: string; cat: VaultFileEntry['category'] }> = [
    { dir: 'hujjatlar', cat: 'hujjatlar' },
    { dir: 'arizalar', cat: 'arizalar' },
  ];

  for (const { dir, cat } of categories) {
    const targetDir = path.join(folderPath, dir);
    if (!fs.existsSync(targetDir)) continue;
    for (const fileName of fs.readdirSync(targetDir)) {
      const fullFile = path.join(targetDir, fileName);
      const stat = fs.statSync(fullFile);
      if (stat.isFile()) {
        entries.push({
          name: fileName,
          category: cat,
          size: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          relativePath: path.join('ovchilar', folderName, dir, fileName),
        });
      }
    }
  }

  const metaFile = path.join(folderPath, 'shaxsiy_malumotlar.json');
  if (fs.existsSync(metaFile)) {
    const stat = fs.statSync(metaFile);
    entries.push({
      name: 'shaxsiy_malumotlar.json',
      category: 'meta',
      size: stat.size,
      modifiedAt: stat.mtime.toISOString(),
      relativePath: path.join('ovchilar', folderName, 'shaxsiy_malumotlar.json'),
    });
  }

  return entries.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

function createInitialSeed(): RegistryStore {
  const now = new Date().toISOString();
  const sampleHunters: HunterRecord[] = [
    {
      id: 'h_1001',
      folderName: sanitizeFolderSlug('Karimov Rustam Baxtiyorovich', '31405885210014'),
      fullName: 'Karimov Rustam Baxtiyorovich',
      pinfl: '31405885210014',
      passportSeriesNumber: 'AD 4829104',
      birthDate: '1988-05-14',
      phone: '+998 90 412-33-18',
      region: 'Toshkent viloyati',
      district: 'Bo‘stonliq tumani',
      address: 'G‘azalkent shahri, Amir Temur ko‘chasi, 42-uy',
      hunterCardNumber: 'OV-2019-04812',
      hunterCardIssuedDate: '2019-03-11',
      medicalCertNumber: '086-TIB-77412',
      medicalCertExpiry: addDaysISO(18),
      safeInspectionDate: addDaysISO(-45),
      safeInspectionStatus: 'Talabga javob beradi',
      weapons: [
        {
          id: 'w_2001',
          type: 'Silliq stvolli',
          model: 'MP-155',
          caliber: '12/76',
          serialNumber: '1915508421',
          manufactureYear: '2019',
          permitSeries: 'ROX',
          permitNumber: '048291',
          issuedDate: addDaysISO(-1084),
          expiryDate: addDaysISO(11),
          storageAddress: 'G‘azalkent shahri, Amir Temur ko‘chasi, 42-uy',
          notes: 'Yillik ko‘rikdan o‘tgan, temir seyf devorga mahkamlangan.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'h_1002',
      folderName: sanitizeFolderSlug('Tursunov Dilshod Anvarovich', '30209794110028'),
      fullName: 'Tursunov Dilshod Anvarovich',
      pinfl: '30209794110028',
      passportSeriesNumber: 'AB 7193402',
      birthDate: '1979-09-02',
      phone: '+998 93 558-19-04',
      region: 'Samarqand viloyati',
      district: 'Urgut tumani',
      address: 'Navoiy MFY, Bog‘ishamol ko‘chasi, 15-uy',
      hunterCardNumber: 'OV-2016-01944',
      hunterCardIssuedDate: '2016-08-20',
      medicalCertNumber: '086-TIB-31904',
      medicalCertExpiry: addDaysISO(140),
      safeInspectionDate: addDaysISO(-120),
      safeInspectionStatus: 'Talabga javob beradi',
      weapons: [
        {
          id: 'w_2002',
          type: 'Silliq stvolli',
          model: 'TOZ-34ER',
          caliber: '12/70',
          serialNumber: '043409112',
          manufactureYear: '2004',
          permitSeries: 'ROX',
          permitNumber: '031185',
          issuedDate: addDaysISO(-1107),
          expiryDate: addDaysISO(-12),
          storageAddress: 'Navoiy MFY, Bog‘ishamol ko‘chasi, 15-uy',
          notes: 'Muddat o‘tganligi sababli zudlik bilan ogohlantirish va qayta rasmiylashtirish lozim.',
        },
        {
          id: 'w_2003',
          type: 'O‘yiq stvolli',
          model: 'Saiga-MK',
          caliber: '7.62x39',
          serialNumber: '17099314',
          manufactureYear: '2017',
          permitSeries: 'ROX',
          permitNumber: '074420',
          issuedDate: addDaysISO(-710),
          expiryDate: addDaysISO(385),
          storageAddress: 'Navoiy MFY, Bog‘ishamol ko‘chasi, 15-uy',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'h_1003',
      folderName: sanitizeFolderSlug('Qodirov Farrux Shavkatovich', '32511853320009'),
      fullName: 'Qodirov Farrux Shavkatovich',
      pinfl: '32511853320009',
      passportSeriesNumber: 'AC 3049811',
      birthDate: '1985-11-25',
      phone: '+998 97 214-88-70',
      region: 'Toshkent viloyati',
      district: 'Qibray tumani',
      address: 'Do‘rmon MFY, Mustaqillik ko‘chasi, 8-uy',
      hunterCardNumber: 'OV-2021-08301',
      hunterCardIssuedDate: '2021-05-04',
      medicalCertNumber: '086-TIB-90211',
      medicalCertExpiry: addDaysISO(25),
      safeInspectionDate: addDaysISO(-19),
      safeInspectionStatus: 'Talabga javob beradi',
      weapons: [
        {
          id: 'w_2004',
          type: 'Silliq stvolli',
          model: 'IZh-27EM',
          caliber: '12/70',
          serialNumber: '08274410',
          manufactureYear: '2008',
          permitSeries: 'ROX',
          permitNumber: '061904',
          issuedDate: addDaysISO(-1071),
          expiryDate: addDaysISO(24),
          storageAddress: 'Do‘rmon MFY, Mustaqillik ko‘chasi, 8-uy',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'h_1004',
      folderName: sanitizeFolderSlug('Normatov Jasur Olimjonovich', '31907912240051'),
      fullName: 'Normatov Jasur Olimjonovich',
      pinfl: '31907912240051',
      passportSeriesNumber: 'AE 1184520',
      birthDate: '1991-07-19',
      phone: '+998 91 640-12-90',
      region: 'Farg‘ona viloyati',
      district: 'Quva tumani',
      address: 'Guliston MFY, Yoshlik ko‘chasi, 27-uy',
      hunterCardNumber: 'OV-2023-11205',
      hunterCardIssuedDate: '2023-02-14',
      medicalCertNumber: '086-TIB-55190',
      medicalCertExpiry: addDaysISO(280),
      safeInspectionDate: addDaysISO(-60),
      safeInspectionStatus: 'Talabga javob beradi',
      weapons: [
        {
          id: 'w_2005',
          type: 'Kombinatsiyalangan',
          model: 'IZh-94 Tayga',
          caliber: '12/70 · 7.62x51',
          serialNumber: '14940229',
          manufactureYear: '2014',
          permitSeries: 'ROX',
          permitNumber: '088310',
          issuedDate: addDaysISO(-480),
          expiryDate: addDaysISO(615),
          storageAddress: 'Guliston MFY, Yoshlik ko‘chasi, 27-uy',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  for (const h of sampleHunters) {
    const folderPath = ensureHunterFolderStructure(h);
    const notePath = path.join(folderPath, 'hujjatlar', 'eslatma_seyf_tekshiruvi.txt');
    if (!fs.existsSync(notePath)) {
      fs.writeFileSync(
        notePath,
        `Ovchi: ${h.fullName}\nJSHSHIR: ${h.pinfl}\nSeyf holati: ${h.safeInspectionStatus}\nTekshiruv sanasi: ${h.safeInspectionDate}\n`,
        'utf8'
      );
    }
  }

  return {
    hunters: sampleHunters,
    auditLogs: [
      {
        id: 'log_init',
        timestamp: now,
        actor: 'Tizim',
        action: 'Mahalliy baza yaratildi',
        target: 'local_vault',
        details: '4 nafar ovchi profili va alohida shaxsiy papkalar diskda shakllantirildi.',
      },
    ],
    settings: {
      departmentName: 'Zarafshon shahar IIB JXX JTSB NLG',
      authorityTitle: 'Zarafshon shahar IIB boshlig‘i podpolkovnik',
      authorityHeadName: 'S.Sh.Latipovga',
      vaultNoticeDays: 30,
      bhmAmount: 440000,
      ministryHeaderTop: 'O‘ZBEKISTON RESPUBLIKASI ICHKI ISHLAR VAZIRLIGI',
      regionOfficeName: 'Navoiy viloyati Ichki ishlar boshqarmasi',
      cityOfficeName: 'Zarafshon shahar Ichki ishlar bo‘limi',
      officeAddress: '210300. Zarafshon sh., Sanoat hududi, k-7-uy.',
      cityName: 'Zarafshon shahri',
      chiefRank: 'podpolkovnik',
      chiefName: 'S.Sh.Latipov',
      regionLicensingTitle: 'Navoiy viloyati IIB JXX JTSB boshlig‘i podpolkovnik',
      regionLicensingHead: 'O.E.Isroilovga',
      ministryTitle:
        'O‘zbekiston Respublikasi IIV Jamoat xavfsizligi departamenti boshlig‘ining o‘rinbosari — Jamoat tartibini saqlash xizmati boshlig‘i, polkovnik',
      ministryHead: 'O.N.Sharipovga',
      inspectorRankTitle: 'Zarafshon shahar IIB JXX JTSB NLG katta inspektori',
      inspectorPhone: '93-439-13-31',
      expertOfficeName: 'Navoiy viloyati IIB NKMK IIB EKG eksperti podpolkovnik',
      expertName: 'Sh.I.Xasanov',
    },
  };
}

const DEFAULT_SETTINGS: RegistrySettings = {
  departmentName: 'Zarafshon shahar IIB JXX JTSB NLG',
  authorityTitle: 'Zarafshon shahar IIB boshlig‘i podpolkovnik',
  authorityHeadName: 'S.Sh.Latipovga',
  vaultNoticeDays: 30,
  bhmAmount: 440000,
  ministryHeaderTop: 'O‘ZBEKISTON RESPUBLIKASI ICHKI ISHLAR VAZIRLIGI',
  regionOfficeName: 'Navoiy viloyati Ichki ishlar boshqarmasi',
  cityOfficeName: 'Zarafshon shahar Ichki ishlar bo‘limi',
  officeAddress: '210300. Zarafshon sh., Sanoat hududi, k-7-uy.',
  cityName: 'Zarafshon shahri',
  chiefRank: 'podpolkovnik',
  chiefName: 'S.Sh.Latipov',
  regionLicensingTitle: 'Navoiy viloyati IIB JXX JTSB boshlig‘i podpolkovnik',
  regionLicensingHead: 'O.E.Isroilovga',
  ministryTitle:
    'O‘zbekiston Respublikasi IIV Jamoat xavfsizligi departamenti boshlig‘ining o‘rinbosari — Jamoat tartibini saqlash xizmati boshlig‘i, polkovnik',
  ministryHead: 'O.N.Sharipovga',
  inspectorRankTitle: 'Zarafshon shahar IIB JXX JTSB NLG katta inspektori',
  inspectorPhone: '93-439-13-31',
  expertOfficeName: 'Navoiy viloyati IIB NKMK IIB EKG eksperti podpolkovnik',
  expertName: 'Sh.I.Xasanov',
};

function readRegistry(): RegistryStore {
  ensureVaultDirectories();
  if (!fs.existsSync(REGISTRY_FILE)) {
    const seed = createInitialSeed();
    fs.writeFileSync(REGISTRY_FILE, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const raw = fs.readFileSync(REGISTRY_FILE, 'utf8');
  const parsed = JSON.parse(raw) as RegistryStore;
  parsed.settings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings || {}),
    bhmAmount:
      typeof parsed.settings?.bhmAmount === 'number' && parsed.settings.bhmAmount > 0
        ? parsed.settings.bhmAmount
        : DEFAULT_SETTINGS.bhmAmount,
  };
  for (const hunter of parsed.hunters) {
    ensureHunterFolderStructure(hunter);
  }
  return parsed;
}

function writeRegistry(store: RegistryStore) {
  ensureVaultDirectories();
  const tmpFile = `${REGISTRY_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, REGISTRY_FILE);
}

function appendAudit(store: RegistryStore, actor: string, action: string, target: string, details: string) {
  store.auditLogs.unshift({
    id: `log_${crypto.randomBytes(5).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    target,
    details,
  });
  if (store.auditLogs.length > 300) {
    store.auditLogs = store.auditLogs.slice(0, 300);
  }
}

function resolveHunterPhotoPath(hunter: HunterRecord): string | null {
  const candidates = hunter.photoFileName
    ? [sanitizeFileName(hunter.photoFileName), 'foto.jpg', 'foto.png']
    : ['foto.jpg', 'foto.png'];
  for (const name of candidates) {
    const p = safeResolveInside(HUNTERS_DIR, hunter.folderName, name);
    if (p && fs.existsSync(p) && fs.statSync(p).isFile()) {
      return p;
    }
  }
  return null;
}

function enrichHunter(hunter: HunterRecord): HunterWithFiles {
  return {
    ...hunter,
    folderPathDisplay: `local_vault/ovchilar/${hunter.folderName}`,
    hasPhoto: Boolean(resolveHunterPhotoPath(hunter)),
    files: listHunterFiles(hunter.folderName),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildOfficialApplicationHtml(
  hunter: HunterRecord,
  weapon: WeaponRecord | undefined,
  payload: ApplicationFormPayload
): string {
  const safe = (v?: string) => escapeHtml((v || '').trim());
  const weaponLine = weapon
    ? `${safe(weapon.type)} "${safe(weapon.model)}" (${safe(weapon.caliber)} kalibr, seriya raqami ${safe(weapon.serialNumber)}, ${safe(weapon.manufactureYear)}-yil, ruxsatnoma ${safe(weapon.permitSeries)} № ${safe(weapon.permitNumber)}, amal qilish muddati ${safe(weapon.expiryDate)})`
    : safe(payload.targetWeaponSpec || 'Yangi sotib olinadigan ov quroli');

  let bodyParagraph = '';
  switch (payload.purpose) {
    case 'Ruxsatnoma muddatini uzaytirish':
      bodyParagraph = `Menga tegishli bo‘lgan ${weaponLine} rusumli ov qurolini saqlash va olib yurish ruxsatnomasining amal qilish muddati tugayotganligi munosabati bilan, amaldagi qonunchilik talablariga muvofiq ruxsatnoma muddatini navbatdagi muddatga uzaytirib berishingizni so‘rayman.`;
      break;
    case 'Yangi ov qurolini sotib olishga ruxsatnoma olish':
      bodyParagraph = `Ovchilik faoliyatini amalga oshirish maqsadida ${safe(payload.targetWeaponSpec || 'silliq stvolli ov quroli')} sotib olishim uchun belgilangan tartibda qurol sotib olishga ruxsatnoma rasmiylashtirib berishingizni so‘rayman. Yashash manzilimda qurolni xavfsiz saqlash uchun talabga javob beradigan temir seyf mavjud.`;
      break;
    case 'Sotib olingan ov qurolini ro‘yxatga olish (ROX)':
      bodyParagraph = `Qonuniy tartibda sotib olingan ${weaponLine} rusumli ov qurolini davlat hisobiga qo‘yishingizni hamda menga qurolni saqlash va olib yurish huquqini beruvchi ROX ruxsatnomasini rasmiylashtirib berishingizni so‘rayman.`;
      break;
    case 'Qurolni boshqa shaxsga qayta rasmiylashtirish':
      bodyParagraph = `Menga tegishli bo‘lgan ${weaponLine} rusumli ov qurolini fuqaro ${safe(payload.recipientFullName || '________________')} (JSHSHIR: ${safe(payload.recipientPinfl || '______________')}) nomiga belgilangan tartibda qayta rasmiylashtirib (hisobdan chiqarib) berishingizni so‘rayman.`;
      break;
    case 'Yo‘qolgan yoki yaroqsiz ruxsatnoma dublikatini olish':
      bodyParagraph = `Menga tegishli bo‘lgan ${weaponLine} rusumli ov qurolining ruxsatnomasi yaroqsiz holga kelganligi (yoki yo‘qolganligi) sababli, belgilangan tartibda ruxsatnoma dublikatini rasmiylashtirib berishingizni so‘rayman.`;
      break;
    case 'Yashash manzili o‘zgarganligi sababli hisobga qo‘yish':
      bodyParagraph = `Doimiy yashash manzilim (${safe(hunter.region)}, ${safe(hunter.district)}, ${safe(hunter.address)}) o‘zgarganligi munosabati bilan menga tegishli ${weaponLine} rusumli ov qurolini yangi manzil bo‘yicha hisobga qo‘yishingizni so‘rayman.`;
      break;
  }

  const attachmentsHtml = payload.attachments.length
    ? payload.attachments.map((item, idx) => `<li>${idx + 1}. ${safe(item)}</li>`).join('\n')
    : '<li>1. Shaxsni tasdiqlovchi hujjat nusxasi</li>';

  return `<!doctype html>
<html lang="uz">
<head>
<meta charset="UTF-8" />
<title>Ariza - ${safe(hunter.fullName)}</title>
<style>
  body { font-family: "Times New Roman", Georgia, serif; font-size: 13.5pt; line-height: 1.55; color: #111; max-width: 720px; margin: 40px auto; padding: 20px 36px; }
  .header-block { margin-left: 46%; margin-bottom: 28px; }
  .title { text-align: center; font-weight: bold; letter-spacing: 0.1em; font-size: 15pt; margin: 24px 0 18px; }
  .body-text { text-indent: 36px; text-align: justify; margin-bottom: 14px; }
  .meta-box { margin: 16px 0; padding: 10px 14px; border: 1px solid #bbb; font-size: 11.5pt; }
  .attachments { margin: 18px 0; }
  .attachments ul { list-style: none; padding-left: 16px; margin: 6px 0; }
  .footer-sign { display: flex; justify-content: space-between; margin-top: 44px; font-weight: normal; }
</style>
</head>
<body>
  <div class="header-block">
    <div><strong>${safe(payload.authorityTitle)}</strong></div>
    <div>${safe(payload.authorityHeadName)}</div>
    <div style="margin-top: 10px;">Fuqaro: <strong>${safe(hunter.fullName)}</strong> dan</div>
    <div>Manzil: ${safe(hunter.region)}, ${safe(hunter.district)}, ${safe(hunter.address)}</div>
    <div>JSHSHIR: ${safe(hunter.pinfl)} · Pasport: ${safe(hunter.passportSeriesNumber)}</div>
    <div>Telefon: ${safe(hunter.phone)}</div>
  </div>

  <div class="title">A R I Z A</div>

  <p class="body-text">${bodyParagraph}</p>

  <div class="meta-box">
    <div><strong>Ariza maqsadi:</strong> ${safe(payload.purpose)}</div>
    <div><strong>Ovchilik guvohnomasi:</strong> ${safe(hunter.hunterCardNumber)} (berilgan: ${safe(hunter.hunterCardIssuedDate)})</div>
    <div><strong>Tibbiy ma’lumotnoma (086/u):</strong> № ${safe(hunter.medicalCertNumber)} (amal qilish muddati: ${safe(hunter.medicalCertExpiry)})</div>
    <div><strong>Seyf tekshiruvi holati:</strong> ${safe(hunter.safeInspectionStatus)} (${safe(hunter.safeInspectionDate)})</div>
    ${payload.receiptNumber ? `<div><strong>Davlat boji kvitansiya raqami:</strong> ${safe(payload.receiptNumber)}</div>` : ''}
    ${payload.extraNotes ? `<div><strong>Qo‘shimcha ma’lumot:</strong> ${safe(payload.extraNotes)}</div>` : ''}
  </div>

  <div class="attachments">
    <div><strong>Arizaga ilova qilinadigan hujjatlar:</strong></div>
    <ul>
      ${attachmentsHtml}
    </ul>
  </div>

  <div class="footer-sign">
    <div>Sana: <strong>${safe(payload.applicationDate)}</strong></div>
    <div>Imzo: ___________________ / ${safe(hunter.fullName)} /</div>
  </div>
</body>
</html>`;
}

async function startServer() {
  ensureVaultDirectories();
  readRegistry();

  const app = express();
  app.use(express.json({ limit: '16mb' }));

  // Strict Offline Security Headers: prohibit outbound network connections from browser
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; font-src 'self' data:;"
    );
    next();
  });

  // Auth Middleware
  interface AuthedRequest extends Request {
    inspectorName?: string;
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const verified = verifySessionToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Sessiya muddati tugagan yoki noto‘g‘ri token' });
      return;
    }
    req.inspectorName = verified.inspectorName;
    next();
  }

  // --- AUTH ROUTES ---
  app.get('/api/auth/status', (req: AuthedRequest, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const stored = readAuthStore();
    const initialized = Boolean(envPasscode || stored);

    let authenticated = false;
    let inspectorName = stored?.inspectorName || 'Inspektor';
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const verified = verifySessionToken(authHeader.slice(7).trim());
      if (verified) {
        authenticated = true;
        inspectorName = verified.inspectorName;
      }
    }

    res.json({
      initialized,
      authenticated,
      inspectorName: authenticated ? inspectorName : undefined,
      usesEnvPasscode: Boolean(envPasscode),
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode || readAuthStore()) {
      res.status(409).json({ error: 'Kirish paroli allaqachon o‘rnatilgan' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const inspectorName =
      typeof req.body?.inspectorName === 'string' && req.body.inspectorName.trim()
        ? req.body.inspectorName.trim().slice(0, 80)
        : 'Mas’ul inspektor';

    if (passcode.length < 4) {
      res.status(400).json({ error: 'Parol kamida 4 ta belgidan iborat bo‘lishi kerak' });
      return;
    }

    const { salt, hash } = hashPasscode(passcode);
    const authData: AuthStore = {
      salt,
      hash,
      inspectorName,
      createdAt: new Date().toISOString(),
    };
    try {
      fs.writeFileSync(AUTH_FILE, JSON.stringify(authData, null, 2), { encoding: 'utf8', flag: 'wx' });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'EEXIST') {
        res.status(409).json({ error: 'Kirish paroli allaqachon o‘rnatilgan' });
        return;
      }
      throw err;
    }

    const store = readRegistry();
    appendAudit(store, inspectorName, 'Xavfsizlik paroli o‘rnatildi', '.auth.json', 'Birinchi ishga tushirish himoyasi faollashtirildi.');
    writeRegistry(store);

    const token = createSessionToken(inspectorName);
    res.json({ token, inspectorName });
  });

  app.post('/api/auth/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const stored = readAuthStore();

    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Parol noto‘g‘ri' });
        return;
      }
      const inspectorName = stored?.inspectorName || 'Mas’ul inspektor';
      const token = createSessionToken(inspectorName);
      res.json({ token, inspectorName });
      return;
    }

    if (!stored) {
      res.status(400).json({ error: 'Tizim paroli hali sozlanmagan' });
      return;
    }

    if (!verifyPasscode(passcode, stored.salt, stored.hash)) {
      res.status(401).json({ error: 'Parol noto‘g‘ri' });
      return;
    }

    const store = readRegistry();
    appendAudit(store, stored.inspectorName, 'Tizimga kirildi', 'Mahalliy seans', 'Inspektor mahalliy bazani ochdi.');
    writeRegistry(store);

    const token = createSessionToken(stored.inspectorName);
    res.json({ token, inspectorName: stored.inspectorName });
  });

  app.post('/api/auth/change-passcode', requireAuth, (req: AuthedRequest, res) => {
    if ((process.env.ADMIN_PASSCODE || '').trim()) {
      res.status(400).json({ error: 'Parol muhit o‘zgaruvchisi orqali boshqariladi' });
      return;
    }
    const currentPasscode = typeof req.body?.currentPasscode === 'string' ? req.body.currentPasscode.trim() : '';
    const newPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    const stored = readAuthStore();
    if (!stored || !verifyPasscode(currentPasscode, stored.salt, stored.hash)) {
      res.status(401).json({ error: 'Joriy parol noto‘g‘ri' });
      return;
    }
    if (newPasscode.length < 4) {
      res.status(400).json({ error: 'Yangi parol kamida 4 ta belgidan iborat bo‘lishi kerak' });
      return;
    }
    const { salt, hash } = hashPasscode(newPasscode);
    stored.salt = salt;
    stored.hash = hash;
    fs.writeFileSync(AUTH_FILE, JSON.stringify(stored, null, 2), 'utf8');

    const store = readRegistry();
    appendAudit(store, req.inspectorName || 'Inspektor', 'Parol yangilandi', '.auth.json', 'Mahalliy kirish paroli o‘zgartirildi.');
    writeRegistry(store);

    res.json({ ok: true });
  });

  // --- VAULT STATUS & SETTINGS ---
  app.get('/api/vault/status', requireAuth, (_req, res) => {
    const store = readRegistry();
    let totalFiles = 0;
    let weaponsCount = 0;
    for (const h of store.hunters) {
      weaponsCount += h.weapons.length;
      totalFiles += listHunterFiles(h.folderName).length;
    }
    res.json({
      vaultRoot: VAULT_ROOT,
      huntersCount: store.hunters.length,
      weaponsCount,
      totalFolders: store.hunters.length,
      totalFiles,
      offlineEnforced: true,
      settings: store.settings,
    });
  });

  app.put('/api/vault/settings', requireAuth, (req: AuthedRequest, res) => {
    const store = readRegistry();
    const s = req.body as Partial<RegistrySettings>;
    const pickStr = (val: unknown, fallback: string) =>
      typeof val === 'string' && val.trim() ? val.trim() : fallback;

    store.settings = {
      departmentName: pickStr(s.departmentName, store.settings.departmentName),
      authorityTitle: pickStr(s.authorityTitle, store.settings.authorityTitle),
      authorityHeadName: pickStr(s.authorityHeadName, store.settings.authorityHeadName),
      vaultNoticeDays:
        typeof s.vaultNoticeDays === 'number' && s.vaultNoticeDays >= 7 && s.vaultNoticeDays <= 180
          ? s.vaultNoticeDays
          : store.settings.vaultNoticeDays,
      bhmAmount:
        typeof s.bhmAmount === 'number' && Number.isFinite(s.bhmAmount) && s.bhmAmount >= 10000
          ? Math.round(s.bhmAmount)
          : store.settings.bhmAmount,
      ministryHeaderTop: pickStr(s.ministryHeaderTop, store.settings.ministryHeaderTop),
      regionOfficeName: pickStr(s.regionOfficeName, store.settings.regionOfficeName),
      cityOfficeName: pickStr(s.cityOfficeName, store.settings.cityOfficeName),
      officeAddress: pickStr(s.officeAddress, store.settings.officeAddress),
      cityName: pickStr(s.cityName, store.settings.cityName),
      chiefRank: pickStr(s.chiefRank, store.settings.chiefRank),
      chiefName: pickStr(s.chiefName, store.settings.chiefName),
      regionLicensingTitle: pickStr(s.regionLicensingTitle, store.settings.regionLicensingTitle),
      regionLicensingHead: pickStr(s.regionLicensingHead, store.settings.regionLicensingHead),
      ministryTitle: pickStr(s.ministryTitle, store.settings.ministryTitle),
      ministryHead: pickStr(s.ministryHead, store.settings.ministryHead),
      inspectorRankTitle: pickStr(s.inspectorRankTitle, store.settings.inspectorRankTitle),
      inspectorPhone: pickStr(s.inspectorPhone, store.settings.inspectorPhone),
      expertOfficeName: pickStr(s.expertOfficeName, store.settings.expertOfficeName),
      expertName: pickStr(s.expertName, store.settings.expertName),
    };
    appendAudit(
      store,
      req.inspectorName || 'Inspektor',
      'Sozlamalar va BHM yangilandi',
      'registry.json',
      `BHM: ${store.settings.bhmAmount} so‘m · Ogohlantirish: ${store.settings.vaultNoticeDays} kun`
    );
    writeRegistry(store);
    res.json(store.settings);
  });

  app.get('/api/audit', requireAuth, (_req, res) => {
    const store = readRegistry();
    res.json(store.auditLogs);
  });

  // --- LOCAL BACKUP EXPORT & RESTORE ---
  app.get('/api/vault/backup', requireAuth, (req: AuthedRequest, res) => {
    const store = readRegistry();
    const hunterArchives = store.hunters.map((h) => {
      const files = listHunterFiles(h.folderName).map((f) => {
        if (f.category === 'meta') return null;
        const filePath = safeResolveInside(HUNTERS_DIR, h.folderName, f.category, f.name);
        if (!filePath || !fs.existsSync(filePath)) return null;
        return {
          name: f.name,
          category: f.category,
          base64: fs.readFileSync(filePath).toString('base64'),
        };
      }).filter(Boolean);
      const photoPath = resolveHunterPhotoPath(h);
      const photo =
        photoPath && fs.existsSync(photoPath)
          ? {
              fileName: path.basename(photoPath),
              base64: fs.readFileSync(photoPath).toString('base64'),
            }
          : null;
      return { hunterId: h.id, folderName: h.folderName, photo, files };
    });

    appendAudit(store, req.inspectorName || 'Inspektor', 'Mahalliy zaxira nusxa olindi', 'backup.json', `${store.hunters.length} ta ovchi papkalari bilan arxivlandi.`);
    writeRegistry(store);

    const backupPayload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      registry: store,
      hunterArchives,
    };
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="QurolNazorat_Zaxira_${dateStamp}.json"`);
    res.send(JSON.stringify(backupPayload, null, 2));
  });

  // --- HUNTERS CRUD & ISOLATED FOLDERS ---
  app.get('/api/hunters', requireAuth, (_req, res) => {
    const store = readRegistry();
    res.json(store.hunters.map(enrichHunter));
  });

  app.post('/api/hunters', requireAuth, (req: AuthedRequest, res) => {
    const body = req.body as Partial<HunterRecord>;
    if (!body.fullName?.trim() || !body.pinfl?.trim()) {
      res.status(400).json({ error: 'Ovchi F.I.Sh va JSHSHIR kiritilishi shart' });
      return;
    }

    const store = readRegistry();
    const cleanPinfl = body.pinfl.replace(/\D/g, '');
    if (cleanPinfl.length !== 14) {
      res.status(400).json({ error: 'JSHSHIR 14 ta raqamdan iborat bo‘lishi kerak' });
      return;
    }
    if (store.hunters.some((h) => h.pinfl === cleanPinfl)) {
      res.status(409).json({ error: 'Ushbu JSHSHIR raqamli ovchi bazada mavjud' });
      return;
    }

    const now = new Date().toISOString();
    const folderName = sanitizeFolderSlug(body.fullName, cleanPinfl);
    const weapons: WeaponRecord[] = Array.isArray(body.weapons)
      ? body.weapons.map((w) => ({
          id: w.id || `w_${crypto.randomBytes(4).toString('hex')}`,
          type: w.type || 'Silliq stvolli',
          model: (w.model || '').trim(),
          caliber: (w.caliber || '').trim(),
          serialNumber: (w.serialNumber || '').trim(),
          manufactureYear: (w.manufactureYear || '').trim(),
          permitSeries: (w.permitSeries || 'ROX').trim(),
          permitNumber: (w.permitNumber || '').trim(),
          issuedDate: w.issuedDate || now.slice(0, 10),
          expiryDate: w.expiryDate || addDaysISO(1095),
          storageAddress: (w.storageAddress || body.address || '').trim(),
          notes: (w.notes || '').trim(),
          barrelCount: (w.barrelCount || '').trim(),
          manufacturerCountry: (w.manufacturerCountry || '').trim(),
          manufacturerOrigin: w.manufacturerOrigin || '1',
          weaponPurposeCode: w.weaponPurposeCode || '3',
          ownershipRightCode: w.ownershipRightCode || '4',
        }))
      : [];

    const newHunter: HunterRecord = {
      id: `h_${crypto.randomBytes(4).toString('hex')}`,
      folderName,
      fullName: body.fullName.trim(),
      pinfl: cleanPinfl,
      passportSeriesNumber: (body.passportSeriesNumber || '').trim().toUpperCase(),
      birthDate: body.birthDate || '',
      phone: (body.phone || '').trim(),
      region: (body.region || '').trim(),
      district: (body.district || '').trim(),
      address: (body.address || '').trim(),
      hunterCardNumber: (body.hunterCardNumber || '').trim(),
      hunterCardIssuedDate: body.hunterCardIssuedDate || '',
      medicalCertNumber: (body.medicalCertNumber || '').trim(),
      medicalCertExpiry: body.medicalCertExpiry || addDaysISO(365),
      safeInspectionDate: body.safeInspectionDate || now.slice(0, 10),
      safeInspectionStatus: body.safeInspectionStatus || 'Talabga javob beradi',
      birthPlace: (body.birthPlace || '').trim(),
      workplace: (body.workplace || '').trim(),
      hunterMemberSinceYear: (body.hunterMemberSinceYear || '').trim(),
      ownershipStartDate: body.ownershipStartDate || '',
      priorLegalNotes: (body.priorLegalNotes || '').trim(),
      weapons,
      createdAt: now,
      updatedAt: now,
    };

    ensureHunterFolderStructure(newHunter);
    store.hunters.unshift(newHunter);
    appendAudit(
      store,
      req.inspectorName || 'Inspektor',
      'Yangi ovchi va shaxsiy papka yaratildi',
      newHunter.folderName,
      `${newHunter.fullName} (${newHunter.weapons.length} ta qurol) bazaga qo‘shildi.`
    );
    writeRegistry(store);

    res.status(201).json(enrichHunter(newHunter));
  });

  app.put('/api/hunters/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = readRegistry();
    const index = store.hunters.findIndex((h) => h.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }
    const existing = store.hunters[index];
    const body = req.body as Partial<HunterRecord>;
    const updated: HunterRecord = {
      ...existing,
      fullName: body.fullName?.trim() || existing.fullName,
      passportSeriesNumber: body.passportSeriesNumber?.trim().toUpperCase() ?? existing.passportSeriesNumber,
      birthDate: body.birthDate ?? existing.birthDate,
      phone: body.phone?.trim() ?? existing.phone,
      region: body.region?.trim() ?? existing.region,
      district: body.district?.trim() ?? existing.district,
      address: body.address?.trim() ?? existing.address,
      hunterCardNumber: body.hunterCardNumber?.trim() ?? existing.hunterCardNumber,
      hunterCardIssuedDate: body.hunterCardIssuedDate ?? existing.hunterCardIssuedDate,
      medicalCertNumber: body.medicalCertNumber?.trim() ?? existing.medicalCertNumber,
      medicalCertExpiry: body.medicalCertExpiry ?? existing.medicalCertExpiry,
      safeInspectionDate: body.safeInspectionDate ?? existing.safeInspectionDate,
      safeInspectionStatus: body.safeInspectionStatus ?? existing.safeInspectionStatus,
      birthPlace: body.birthPlace !== undefined ? body.birthPlace.trim() : existing.birthPlace,
      workplace: body.workplace !== undefined ? body.workplace.trim() : existing.workplace,
      hunterMemberSinceYear:
        body.hunterMemberSinceYear !== undefined
          ? body.hunterMemberSinceYear.trim()
          : existing.hunterMemberSinceYear,
      ownershipStartDate: body.ownershipStartDate ?? existing.ownershipStartDate,
      priorLegalNotes:
        body.priorLegalNotes !== undefined ? body.priorLegalNotes.trim() : existing.priorLegalNotes,
      weapons: Array.isArray(body.weapons)
        ? body.weapons.map((w) => ({
            id: typeof w.id === 'string' && w.id.trim() ? w.id.trim() : `w_${crypto.randomBytes(4).toString('hex')}`,
            type: w.type || 'Silliq stvolli',
            model: String(w.model || '').trim(),
            caliber: String(w.caliber || '').trim(),
            serialNumber: String(w.serialNumber || '').trim(),
            manufactureYear: String(w.manufactureYear || '').trim(),
            permitSeries: String(w.permitSeries || 'ROX').trim(),
            permitNumber: String(w.permitNumber || '').trim(),
            issuedDate: String(w.issuedDate || new Date().toISOString().slice(0, 10)),
            expiryDate: String(w.expiryDate || addDaysISO(1095)),
            storageAddress: String(w.storageAddress || body.address || existing.address || '').trim(),
            notes: String(w.notes || '').trim(),
            barrelCount: String(w.barrelCount || '').trim(),
            manufacturerCountry: String(w.manufacturerCountry || '').trim(),
            manufacturerOrigin: w.manufacturerOrigin === '2' ? '2' : '1',
            weaponPurposeCode:
              w.weaponPurposeCode === '1' || w.weaponPurposeCode === '2' || w.weaponPurposeCode === '4'
                ? w.weaponPurposeCode
                : '3',
            ownershipRightCode:
              w.ownershipRightCode === '1' ||
              w.ownershipRightCode === '2' ||
              w.ownershipRightCode === '3' ||
              w.ownershipRightCode === '5'
                ? w.ownershipRightCode
                : '4',
          }))
        : existing.weapons,
      updatedAt: new Date().toISOString(),
    };

    ensureHunterFolderStructure(updated);
    store.hunters[index] = updated;
    appendAudit(store, req.inspectorName || 'Inspektor', 'Ovchi ma’lumotlari yangilandi', updated.folderName, `${updated.fullName} ma’lumotlari tahrirlandi.`);
    writeRegistry(store);
    res.json(enrichHunter(updated));
  });

  app.delete('/api/hunters/:id', requireAuth, (req: AuthedRequest, res) => {
    const store = readRegistry();
    const index = store.hunters.findIndex((h) => h.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }
    const removed = store.hunters[index];
    store.hunters.splice(index, 1);

    const folderPath = safeResolveInside(HUNTERS_DIR, removed.folderName);
    if (folderPath && fs.existsSync(folderPath)) {
      fs.rmSync(folderPath, { recursive: true, force: true });
    }

    appendAudit(store, req.inspectorName || 'Inspektor', 'Ovchi va papkasi o‘chirildi', removed.folderName, `${removed.fullName} yozuvi o‘chirildi.`);
    writeRegistry(store);
    res.json({ ok: true });
  });

  // --- HUNTER ISOLATED FOLDER FILES ---
  app.post('/api/hunters/:id/files', requireAuth, (req: AuthedRequest, res) => {
    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === req.params.id);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }

    const rawName = typeof req.body?.fileName === 'string' ? req.body.fileName : '';
    const base64Data = typeof req.body?.base64 === 'string' ? req.body.base64 : '';
    if (!rawName || !base64Data) {
      res.status(400).json({ error: 'Fayl nomi va tarkibi majburiy' });
      return;
    }

    const cleanName = sanitizeFileName(rawName);
    const ext = path.extname(cleanName).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      res.status(400).json({ error: 'Ruxsat etilmagan fayl turi. Faqat PDF, JPG, PNG, DOC, DOCX, TXT.' });
      return;
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Fayl hajmi 10 MB dan oshmasligi kerak' });
      return;
    }

    ensureHunterFolderStructure(hunter);
    const targetPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, 'hujjatlar', cleanName);
    if (!targetPath) {
      res.status(400).json({ error: 'Noto‘g‘ri fayl yo‘li' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    appendAudit(store, req.inspectorName || 'Inspektor', 'Shaxsiy papkaga hujjat yuklandi', `${hunter.folderName}/hujjatlar/${cleanName}`, `${(buffer.length / 1024).toFixed(1)} KB`);
    writeRegistry(store);
    res.json(enrichHunter(hunter));
  });

  app.get('/api/hunters/:id/files/:category/:fileName', requireAuth, (req, res) => {
    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === req.params.id);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }

    const category = String(req.params.category);
    const fileName = sanitizeFileName(String(req.params.fileName));
    let targetPath: string | null = null;
    if (category === 'hujjatlar' || category === 'arizalar') {
      targetPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, category, fileName);
    } else if (category === 'meta' && fileName === 'shaxsiy_malumotlar.json') {
      targetPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, 'shaxsiy_malumotlar.json');
    }

    if (!targetPath || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Fayl topilmadi' });
      return;
    }

    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.sendFile(targetPath);
  });

  app.delete('/api/hunters/:id/files/:category/:fileName', requireAuth, (req: AuthedRequest, res) => {
    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === req.params.id);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }
    const category = String(req.params.category);
    if (category !== 'hujjatlar' && category !== 'arizalar') {
      res.status(400).json({ error: 'Ushbu faylni o‘chirib bo‘lmaydi' });
      return;
    }
    const fileName = sanitizeFileName(String(req.params.fileName));
    const targetPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, category, fileName);
    if (!targetPath || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Fayl topilmadi' });
      return;
    }

    fs.unlinkSync(targetPath);
    appendAudit(store, req.inspectorName || 'Inspektor', 'Hujjat o‘chirildi', `${hunter.folderName}/${category}/${fileName}`, 'Shaxsiy papkadan olib tashlandi.');
    writeRegistry(store);
    res.json(enrichHunter(hunter));
  });

  // --- HUNTER PORTRAIT PHOTO (STORED INSIDE ISOLATED FOLDER) ---
  app.post('/api/hunters/:id/photo', requireAuth, (req: AuthedRequest, res) => {
    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === req.params.id);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }

    const base64Data = typeof req.body?.base64 === 'string' ? req.body.base64 : '';
    if (!base64Data) {
      res.status(400).json({ error: 'Rasm fayli kiritilmadi' });
      return;
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Rasm hajmi 5 MB dan oshmasligi kerak' });
      return;
    }
    if (!isValidImageBuffer(buffer)) {
      res.status(400).json({ error: 'Faqat haqiqiy JPG yoki PNG rasm yuklash mumkin' });
      return;
    }

    const isPng = buffer[0] === 0x89 && buffer[1] === 0x50;
    const ext = isPng ? '.png' : '.jpg';
    const fileName = `foto${ext}`;

    ensureHunterFolderStructure(hunter);
    // Remove previous photo variant if different extension
    for (const oldName of ['foto.jpg', 'foto.png']) {
      if (oldName !== fileName) {
        const oldPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, oldName);
        if (oldPath && fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
    }

    const targetPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, fileName);
    if (!targetPath) {
      res.status(400).json({ error: 'Noto‘g‘ri fayl yo‘li' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    hunter.photoFileName = fileName;
    hunter.updatedAt = new Date().toISOString();
    ensureHunterFolderStructure(hunter);
    appendAudit(store, req.inspectorName || 'Inspektor', 'Ovchi surati yangilandi', `${hunter.folderName}/${fileName}`, `${(buffer.length / 1024).toFixed(1)} KB`);
    writeRegistry(store);
    res.json(enrichHunter(hunter));
  });

  app.get('/api/hunters/:id/photo', requireAuth, (req, res) => {
    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === req.params.id);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }
    const photoPath = resolveHunterPhotoPath(hunter);
    if (!photoPath) {
      res.status(404).json({ error: 'Rasm topilmadi' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(photoPath);
  });

  app.delete('/api/hunters/:id/photo', requireAuth, (req: AuthedRequest, res) => {
    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === req.params.id);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }
    for (const oldName of ['foto.jpg', 'foto.png']) {
      const oldPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, oldName);
      if (oldPath && fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }
    hunter.photoFileName = undefined;
    hunter.updatedAt = new Date().toISOString();
    ensureHunterFolderStructure(hunter);
    appendAudit(store, req.inspectorName || 'Inspektor', 'Ovchi surati o‘chirildi', hunter.folderName, 'Shaxsiy papkadan olib tashlandi.');
    writeRegistry(store);
    res.json(enrichHunter(hunter));
  });

  // --- AUTOMATED APPLICATION GENERATOR ---
  app.post('/api/applications/generate', requireAuth, (req: AuthedRequest, res) => {
    const payload = req.body as ApplicationFormPayload;
    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === payload.hunterId);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }

    const weapon = payload.weaponId
      ? hunter.weapons.find((w) => w.id === payload.weaponId)
      : hunter.weapons[0];

    const htmlDoc = buildOfficialApplicationHtml(hunter, weapon, payload);
    ensureHunterFolderStructure(hunter);

    const dateTag = (payload.applicationDate || new Date().toISOString().slice(0, 10)).replace(/[^\d-]/g, '');
    const purposeSlug = sanitizeFolderSlug(payload.purpose, '').replace(/_+$/, '').slice(0, 28);
    const fileName = sanitizeFileName(`Ariza_${purposeSlug}_${dateTag}_${crypto.randomBytes(2).toString('hex')}.doc`);

    const targetPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, 'arizalar', fileName);
    if (!targetPath) {
      res.status(400).json({ error: 'Fayl yo‘li xatoligi' });
      return;
    }

    fs.writeFileSync(targetPath, '\ufeff' + htmlDoc, 'utf8');
    appendAudit(
      store,
      req.inspectorName || 'Inspektor',
      'Avtomatik ariza shakllantirildi',
      `${hunter.folderName}/arizalar/${fileName}`,
      `Maqsad: ${payload.purpose}`
    );
    writeRegistry(store);

    res.json({
      fileName,
      html: htmlDoc,
      hunter: enrichHunter(hunter),
    });
  });

  // --- PHONE CAMERA SCANNER BRIDGE (LOCAL LAN / EPHEMERAL PIN SESSIONS) ---
  interface ScanSessionInternal {
    sessionId: string;
    pin: string;
    hunterId: string;
    hunterName: string;
    folderName: string;
    documentLabel: string;
    createdBy: string;
    expiresAt: number;
    uploadedFiles: ScanUploadedItem[];
    failedAttempts: number;
    closed: boolean;
  }

  const scanSessions = new Map<string, ScanSessionInternal>();

  function cleanupExpiredScanSessions() {
    const now = Date.now();
    for (const [id, sess] of scanSessions.entries()) {
      if (sess.closed || sess.expiresAt < now - 60_000) {
        scanSessions.delete(id);
      }
    }
  }

  function getLocalLanBaseUrls(port: number): string[] {
    const urls: string[] = [];
    const nets = os.networkInterfaces();
    for (const ifaceList of Object.values(nets)) {
      if (!ifaceList) continue;
      for (const iface of ifaceList) {
        if (iface.family === 'IPv4' && !iface.internal) {
          urls.push(`http://${iface.address}:${port}`);
        }
      }
    }
    return urls;
  }

  function isValidImageBuffer(buf: Buffer): boolean {
    if (buf.length < 12) return false;
    // JPEG: FF D8 FF
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    const isPng =
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a;
    return isJpeg || isPng;
  }

  app.post('/api/scan/sessions', requireAuth, (req: AuthedRequest, res) => {
    cleanupExpiredScanSessions();
    const hunterId = typeof req.body?.hunterId === 'string' ? req.body.hunterId.trim() : '';
    const documentLabel =
      typeof req.body?.documentLabel === 'string' && req.body.documentLabel.trim()
        ? req.body.documentLabel.trim().slice(0, 60)
        : 'Skanerlangan hujjat';

    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === hunterId);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi topilmadi' });
      return;
    }

    const sessionId = crypto.randomBytes(16).toString('hex');
    const pin = String(crypto.randomInt(1000, 10000));
    const expiresAt = Date.now() + 15 * 60 * 1000;

    const sessionObj: ScanSessionInternal = {
      sessionId,
      pin,
      hunterId: hunter.id,
      hunterName: hunter.fullName,
      folderName: hunter.folderName,
      documentLabel,
      createdBy: req.inspectorName || 'Inspektor',
      expiresAt,
      uploadedFiles: [],
      failedAttempts: 0,
      closed: false,
    };

    scanSessions.set(sessionId, sessionObj);

    res.status(201).json({
      sessionId,
      pin,
      hunterId: hunter.id,
      hunterName: hunter.fullName,
      documentLabel,
      expiresAt,
      lanBaseUrls: getLocalLanBaseUrls(PORT),
      uploadedFiles: [],
      closed: false,
    });
  });

  app.get('/api/scan/sessions/:sessionId/status', requireAuth, (req, res) => {
    const sess = scanSessions.get(String(req.params.sessionId));
    if (!sess) {
      res.status(404).json({ error: 'Skaner sessiyasi topilmadi' });
      return;
    }
    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === sess.hunterId);
    res.json({
      sessionId: sess.sessionId,
      pin: sess.pin,
      hunterId: sess.hunterId,
      hunterName: sess.hunterName,
      documentLabel: sess.documentLabel,
      expiresAt: sess.expiresAt,
      lanBaseUrls: getLocalLanBaseUrls(PORT),
      uploadedFiles: sess.uploadedFiles,
      closed: sess.closed || sess.expiresAt < Date.now(),
      hunter: hunter ? enrichHunter(hunter) : undefined,
    });
  });

  app.delete('/api/scan/sessions/:sessionId', requireAuth, (req, res) => {
    const sess = scanSessions.get(String(req.params.sessionId));
    if (sess) {
      sess.closed = true;
      scanSessions.delete(sess.sessionId);
    }
    res.json({ ok: true });
  });

  // Public phone pairing info (returns NO sensitive hunter PII, only name & requested doc label)
  app.get('/api/scan/public/:sessionId', (req, res) => {
    const sess = scanSessions.get(String(req.params.sessionId));
    if (!sess || sess.closed || sess.expiresAt < Date.now()) {
      res.status(404).json({ valid: false, error: 'Sessiya muddati tugagan yoki yopilgan' });
      return;
    }
    res.json({
      valid: true,
      hunterName: sess.hunterName,
      documentLabel: sess.documentLabel,
      expiresAt: sess.expiresAt,
    });
  });

  // Public phone upload guarded by unguessable sessionId + 4-digit PIN + magic-byte validation
  app.post('/api/scan/public/:sessionId/upload', (req, res) => {
    const sess = scanSessions.get(String(req.params.sessionId));
    if (!sess || sess.closed || sess.expiresAt < Date.now()) {
      res.status(404).json({ error: 'Skaner sessiyasi yopilgan yoki muddati tugagan' });
      return;
    }

    const pinInput = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const a = Buffer.from(pinInput);
    const b = Buffer.from(sess.pin);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      sess.failedAttempts += 1;
      if (sess.failedAttempts >= 5) {
        sess.closed = true;
        scanSessions.delete(sess.sessionId);
        res.status(429).json({ error: 'Ko‘p noto‘g‘ri urinish. Sessiya xavfsizlik uchun yopildi, yangi QR kod oching.' });
        return;
      }
      res.status(401).json({ error: 'Tasdiqlash kodi (PIN) noto‘g‘ri' });
      return;
    }
    sess.failedAttempts = 0;

    if (sess.uploadedFiles.length >= 15) {
      res.status(429).json({ error: 'Bitta sessiyada ko‘pi bilan 15 ta hujjat yuborish mumkin' });
      return;
    }

    const label =
      typeof req.body?.documentLabel === 'string' && req.body.documentLabel.trim()
        ? req.body.documentLabel.trim()
        : sess.documentLabel;
    const base64Data = typeof req.body?.base64 === 'string' ? req.body.base64 : '';
    const extInput = req.body?.ext === '.png' ? '.png' : '.jpg';

    if (!base64Data) {
      res.status(400).json({ error: 'Rasm ma’lumoti bo‘sh' });
      return;
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      res.status(400).json({ error: 'Rasm hajmi 10 MB dan oshmasligi kerak' });
      return;
    }
    if (!isValidImageBuffer(buffer)) {
      res.status(400).json({ error: 'Faqat haqiqiy JPG yoki PNG rasm qabul qilinadi' });
      return;
    }

    const store = readRegistry();
    const hunter = store.hunters.find((h) => h.id === sess.hunterId);
    if (!hunter) {
      res.status(404).json({ error: 'Ovchi bazada topilmadi' });
      return;
    }

    ensureHunterFolderStructure(hunter);
    const docSlug = sanitizeFolderSlug(label, '').replace(/_+$/, '').slice(0, 30) || 'Skaner';
    const timeTag = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const cleanName = sanitizeFileName(`Skan_${docSlug}_${timeTag}${extInput}`);

    const targetPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, 'hujjatlar', cleanName);
    if (!targetPath) {
      res.status(400).json({ error: 'Noto‘g‘ri fayl yo‘li' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    const uploadedEntry: ScanUploadedItem = {
      name: cleanName,
      size: buffer.length,
      uploadedAt: new Date().toISOString(),
    };
    sess.uploadedFiles.unshift(uploadedEntry);

    appendAudit(
      store,
      sess.createdBy,
      'Telefondan hujjat skanerlandi',
      `${hunter.folderName}/hujjatlar/${cleanName}`,
      `${label} (${(buffer.length / 1024).toFixed(1)} KB)`
    );
    writeRegistry(store);

    res.status(201).json({
      ok: true,
      file: uploadedEntry,
    });
  });

  // --- SAVE ANY OFFICIAL GENERATED DOCUMENT (.doc HTML WITH UTF-8 BOM) ---
  app.post('/api/documents/save', requireAuth, (req: AuthedRequest, res) => {
    const hunterId = typeof req.body?.hunterId === 'string' ? req.body.hunterId.trim() : '';
    const docPrefix =
      typeof req.body?.docPrefix === 'string' && req.body.docPrefix.trim()
        ? req.body.docPrefix.trim().slice(0, 32)
        : 'Hujjat';
    const docTitle =
      typeof req.body?.docTitle === 'string' && req.body.docTitle.trim()
        ? req.body.docTitle.trim().slice(0, 80)
        : 'Rasmiy hujjat';
    const htmlContent = typeof req.body?.html === 'string' ? req.body.html : '';

    if (!htmlContent.trim()) {
      res.status(400).json({ error: 'Hujjat matni bo‘sh' });
      return;
    }

    const store = readRegistry();
    const dateTag = new Date().toISOString().slice(0, 10);
    const cleanPrefix = sanitizeFolderSlug(docPrefix, '').replace(/_+$/, '').slice(0, 40) || 'Hujjat';
    const fileName = sanitizeFileName(`${cleanPrefix}_${dateTag}_${crypto.randomBytes(2).toString('hex')}.doc`);
    const wrappedHtml = htmlContent.includes('<html')
      ? htmlContent
      : `<!doctype html><html lang="uz"><head><meta charset="UTF-8" /><title>${escapeHtml(docTitle)}</title></head><body>${htmlContent}</body></html>`;

    if (hunterId) {
      const hunter = store.hunters.find((h) => h.id === hunterId);
      if (!hunter) {
        res.status(404).json({ error: 'Ovchi topilmadi' });
        return;
      }
      ensureHunterFolderStructure(hunter);
      const targetPath = safeResolveInside(HUNTERS_DIR, hunter.folderName, 'arizalar', fileName);
      if (!targetPath) {
        res.status(400).json({ error: 'Fayl yo‘li xatoligi' });
        return;
      }
      fs.writeFileSync(targetPath, '\ufeff' + wrappedHtml, 'utf8');
      appendAudit(
        store,
        req.inspectorName || 'Inspektor',
        'Rasmiy hujjat saqlandi',
        `${hunter.folderName}/arizalar/${fileName}`,
        docTitle
      );
      writeRegistry(store);
      res.json({ ok: true, fileName, hunter: enrichHunter(hunter) });
      return;
    }

    // Standalone archive for unlinked documents (e.g. voluntary surrender ballistics decision)
    const generalDir = path.join(VAULT_ROOT, 'umumiy_hujjatlar');
    fs.mkdirSync(generalDir, { recursive: true });
    const targetPath = safeResolveInside(generalDir, fileName);
    if (!targetPath) {
      res.status(400).json({ error: 'Fayl yo‘li xatoligi' });
      return;
    }
    fs.writeFileSync(targetPath, '\ufeff' + wrappedHtml, 'utf8');
    appendAudit(
      store,
      req.inspectorName || 'Inspektor',
      'Umumiy rasmiy hujjat saqlandi',
      `umumiy_hujjatlar/${fileName}`,
      docTitle
    );
    writeRegistry(store);
    res.json({ ok: true, fileName, general: true });
  });

  // --- VITE / STATIC FRONTEND ---
  const distCandidates = [
    path.join(__dirname, 'dist'),
    path.join(__dirname, '..', 'dist'),
  ];
  const distDir = distCandidates.find((dir) => fs.existsSync(path.join(dir, 'index.html'))) || distCandidates[0];
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));
  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API manzili topilmadi' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QurolNazorat mahalliy serveri ishga tushdi: http://127.0.0.1:${PORT}`);
    console.log(`Mahalliy ma'lumotlar ombori: ${VAULT_ROOT}`);
  });
}

startServer();
