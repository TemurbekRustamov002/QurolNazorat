export type WeaponType =
  | 'Silliq stvolli'
  | 'O‘yiq stvolli'
  | 'Kombinatsiyalangan'
  | 'Pnevmatik';

export interface WeaponRecord {
  id: string;
  type: WeaponType;
  model: string;
  caliber: string;
  serialNumber: string;
  manufactureYear: string;
  permitSeries: string;
  permitNumber: string;
  issuedDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  storageAddress: string;
  notes?: string;
  barrelCount?: string;
  manufacturerCountry?: string;
  manufacturerOrigin?: '1' | '2';
  weaponPurposeCode?: '1' | '2' | '3' | '4';
  ownershipRightCode?: '1' | '2' | '3' | '4' | '5';
}

export interface HunterRecord {
  id: string;
  folderName: string;
  fullName: string;
  pinfl: string; // 14 digits
  passportSeriesNumber: string;
  birthDate: string; // YYYY-MM-DD
  phone: string;
  region: string;
  district: string;
  address: string;
  hunterCardNumber: string;
  hunterCardIssuedDate: string;
  medicalCertNumber: string;
  medicalCertExpiry: string; // YYYY-MM-DD
  safeInspectionDate: string; // YYYY-MM-DD
  safeInspectionStatus: 'Talabga javob beradi' | 'Tekshiruv kutilmoqda' | 'Kamchilik aniqlangan';
  birthPlace?: string;
  workplace?: string;
  hunterMemberSinceYear?: string;
  ownershipStartDate?: string; // YYYY-MM-DD for automatic staj calculation
  priorLegalNotes?: string;
  photoFileName?: string;
  weapons: WeaponRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface VaultFileEntry {
  name: string;
  category: 'hujjatlar' | 'arizalar' | 'meta';
  size: number;
  modifiedAt: string;
  relativePath: string;
}

export interface HunterWithFiles extends HunterRecord {
  folderPathDisplay: string;
  hasPhoto: boolean;
  files: VaultFileEntry[];
}

export type ApplicationPurpose =
  | 'Ruxsatnoma muddatini uzaytirish'
  | 'Yangi ov qurolini sotib olishga ruxsatnoma olish'
  | 'Sotib olingan ov qurolini ro‘yxatga olish (ROX)'
  | 'Qurolni boshqa shaxsga qayta rasmiylashtirish'
  | 'Yo‘qolgan yoki yaroqsiz ruxsatnoma dublikatini olish'
  | 'Yashash manzili o‘zgarganligi sababli hisobga qo‘yish';

export interface ApplicationFormPayload {
  hunterId: string;
  weaponId?: string;
  purpose: ApplicationPurpose;
  authorityTitle: string;
  authorityHeadName: string;
  applicantDepartment?: string;
  targetWeaponSpec?: string;
  recipientFullName?: string;
  recipientPinfl?: string;
  receiptNumber: string;
  applicationDate: string;
  attachments: string[];
  extraNotes: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  details: string;
}

export interface RegistrySettings {
  departmentName: string;
  authorityTitle: string;
  authorityHeadName: string;
  vaultNoticeDays: number;
  bhmAmount: number;
  ministryHeaderTop: string;
  regionOfficeName: string;
  cityOfficeName: string;
  officeAddress: string;
  cityName: string;
  chiefRank: string;
  chiefName: string;
  regionLicensingTitle: string;
  regionLicensingHead: string;
  ministryTitle: string;
  ministryHead: string;
  inspectorRankTitle: string;
  inspectorPhone: string;
  expertOfficeName: string;
  expertName: string;
}

export interface AuthStatusResponse {
  initialized: boolean;
  authenticated: boolean;
  inspectorName?: string;
  usesEnvPasscode: boolean;
}

export interface VaultStatusResponse {
  vaultRoot: string;
  huntersCount: number;
  weaponsCount: number;
  totalFolders: number;
  totalFiles: number;
  offlineEnforced: boolean;
  settings: RegistrySettings;
}

export interface ScanUploadedItem {
  name: string;
  size: number;
  uploadedAt: string;
}

export interface ScanSessionInfo {
  sessionId: string;
  pin: string;
  hunterId: string;
  hunterName: string;
  documentLabel: string;
  expiresAt: number;
  lanBaseUrls: string[];
  uploadedFiles: ScanUploadedItem[];
  closed: boolean;
}

export interface ScanPublicInfo {
  valid: boolean;
  hunterName: string;
  documentLabel: string;
  expiresAt: number;
}

