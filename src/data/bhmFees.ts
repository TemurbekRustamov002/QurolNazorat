export interface FeeItem {
  id: string;
  section: 'I' | 'II' | 'III' | 'IV';
  code: string;
  title: string;
  percentOfBhm: number; // e.g. 40 means 40% of BHM
  note?: string;
  supportsQuantity?: boolean;
  unitLabel?: string;
}

export type FeeActionMode = 'new' | 'extend' | 'reissue_or_duplicate';

export const DEFAULT_BHM_AMOUNT = 440000;

export const FEE_SECTIONS: Array<{ id: 'I' | 'II' | 'III' | 'IV'; label: string }> = [
  {
    id: 'I',
    label: 'I. O‘zRda doimiy yashovchi fuqarolar, chet el fuqarolari va fuqaroligi bo‘lmagan shaxslar',
  },
  {
    id: 'II',
    label: 'II. O‘zR hududida vaqtincha turgan chet el fuqarolari uchun',
  },
  {
    id: 'III',
    label: 'III. Vaqtincha turgan chet el fuqarolari va fuqaroligi bo‘lmagan shaxslar uchun',
  },
  {
    id: 'IV',
    label: 'IV. Chet el fuqarolari va fuqaroligi bo‘lmagan shaxslar uchun (tranzit)',
  },
];

// Official schedule transcribed from uploaded PDF (BHM = 440 000 default, dynamically calculated)
export const FEE_SCHEDULE: FeeItem[] = [
  // Section I — 1. Fuqaroviy qurolni olishga doir ruxsatnoma
  {
    id: '1_a',
    section: 'I',
    code: '1.a',
    title: 'Fuqaroviy qurolni olishga: soyli uzun stvolli o‘qotar qurolining har bir donasi uchun',
    percentOfBhm: 40,
    supportsQuantity: true,
  },
  {
    id: '1_b',
    section: 'I',
    code: '1.b',
    title: 'Fuqaroviy qurolni olishga: silliq uzun stvolli o‘qotar qurolining har bir donasi uchun',
    percentOfBhm: 40,
    note: 'Ariza uchun davlat to‘lovi',
    supportsQuantity: true,
  },
  {
    id: '1_v',
    section: 'I',
    code: '1.v',
    title: 'Fuqaroviy qurolni olishga: kombinatsiyalangan uzun stvolli o‘qotar qurolning har bir donasi uchun',
    percentOfBhm: 40,
    supportsQuantity: true,
  },
  {
    id: '1_g',
    section: 'I',
    code: '1.g',
    title: 'Soyli / kombinatsiyalangan qurolning almashtiriladigan soyli stvolining har bir donasi uchun (alohida olishda)',
    percentOfBhm: 20,
    supportsQuantity: true,
  },
  {
    id: '1_d',
    section: 'I',
    code: '1.d',
    title: 'Og‘iz quvvati 7,5 J dan yuqori, kalibri 4,5 mm dan ortiq uzun stvolli pnevmatik ov quroli (har bir donasi)',
    percentOfBhm: 30,
    supportsQuantity: true,
  },
  {
    id: '1_e',
    section: 'I',
    code: '1.e',
    title: 'Og‘iz quvvati 3 J dan yuqori bo‘lgan pnevmatik sport qurolining har bir donasi uchun',
    percentOfBhm: 40,
    supportsQuantity: true,
  },
  {
    id: '1_j',
    section: 'I',
    code: '1.j',
    title: 'Tig‘li sovuq sport qurolining (rapira, shpaga, qilich) har bir donasi uchun',
    percentOfBhm: 10,
    supportsQuantity: true,
  },
  {
    id: '1_z',
    section: 'I',
    code: '1.z',
    title: 'Uloqtirish sport qurolining (kamon, arbalet, nayza) har bir donasi uchun',
    percentOfBhm: 10,
    supportsQuantity: true,
  },
  {
    id: '1_i',
    section: 'I',
    code: '1.i',
    title: 'Signal beruvchi sport qurolining har bir donasi uchun',
    percentOfBhm: 10,
    supportsQuantity: true,
  },
  {
    id: '1_k',
    section: 'I',
    code: '1.k',
    title: 'O‘zini o‘zi himoya qilish qurolining har bir donasi uchun',
    percentOfBhm: 15,
    supportsQuantity: true,
  },

  // Section I — 2. Kolleksiyalash quroli va o‘q-dorilari
  {
    id: '2_a',
    section: 'I',
    code: '2.a',
    title: 'Kolleksiyalash: o‘qotar qurolining har bir donasi uchun',
    percentOfBhm: 15,
    supportsQuantity: true,
  },
  {
    id: '2_b',
    section: 'I',
    code: '2.b',
    title: 'Kolleksiyalash: cheklangan shikast yetkazuvchi o‘qotar qurolning har bir donasi uchun',
    percentOfBhm: 4,
    supportsQuantity: true,
  },
  {
    id: '2_v',
    section: 'I',
    code: '2.v',
    title: 'Kolleksiyalash: pnevmatik qurolning har bir donasi uchun',
    percentOfBhm: 8,
    supportsQuantity: true,
  },
  {
    id: '2_g',
    section: 'I',
    code: '2.g',
    title: 'Kolleksiyalash: signal beruvchi qurolning har bir donasi uchun',
    percentOfBhm: 6,
    supportsQuantity: true,
  },
  {
    id: '2_d',
    section: 'I',
    code: '2.d',
    title: 'Kolleksiyalash: gazli qurolning har bir donasi uchun',
    percentOfBhm: 8,
    supportsQuantity: true,
  },
  {
    id: '2_j',
    section: 'I',
    code: '2.j',
    title: 'Kolleksiyalash: tig‘li sovuq qurolning har bir donasi uchun',
    percentOfBhm: 10,
    supportsQuantity: true,
  },
  {
    id: '2_z',
    section: 'I',
    code: '2.z',
    title: 'Kolleksiyalash: uloqtirish qurolining har bir donasi uchun',
    percentOfBhm: 10,
    supportsQuantity: true,
  },
  {
    id: '2_i',
    section: 'I',
    code: '2.i',
    title: 'Kolleksiyalash: boshqa xildagi qurolning har bir donasi uchun',
    percentOfBhm: 10,
    supportsQuantity: true,
  },
  {
    id: '2_k',
    section: 'I',
    code: '2.k',
    title: 'Kolleksiyalash: o‘q-dorilarning har bir donasi uchun',
    percentOfBhm: 1,
    supportsQuantity: true,
    unitLabel: 'o‘q-dori',
  },

  // Section I — 3..12
  {
    id: '3',
    section: 'I',
    code: '3',
    title: 'Fuqaroviy, mukofot, kolleksiyalash quroli va o‘q-dorilarini realizatsiya qilishga doir ruxsatnoma',
    percentOfBhm: 10,
    note: 'Qurolni sotish uchun',
    supportsQuantity: true,
  },
  {
    id: '4',
    section: 'I',
    code: '4',
    title: 'Fuqaroviy qurolni saqlash va olib yurishga doir ruxsatnoma',
    percentOfBhm: 100,
    note: 'Ruxsatnoma berish uchun',
    supportsQuantity: true,
  },
  {
    id: '5',
    section: 'I',
    code: '5',
    title: 'Mukofot qilingan qurolni saqlash va olib yurishga doir ruxsatnoma',
    percentOfBhm: 200,
    supportsQuantity: true,
  },
  {
    id: '6',
    section: 'I',
    code: '6',
    title: 'Sport o‘qotar, pnevmatik (>3J, >4,5 mm), tig‘li sovuq va uloqtirish sport qurolini saqlashga doir ruxsatnoma',
    percentOfBhm: 100,
    supportsQuantity: true,
  },
  {
    id: '7',
    section: 'I',
    code: '7',
    title: 'Sport, kolleksiyalash va ko‘rgazma quroli hamda o‘q-dorilarini tashishga doir ruxsatnoma',
    percentOfBhm: 20,
    supportsQuantity: false,
  },
  {
    id: '8',
    section: 'I',
    code: '8',
    title: 'Qurol va uning o‘q-dorilarini kolleksiyalashga doir ruxsatnoma',
    percentOfBhm: 100,
    supportsQuantity: false,
  },
  {
    id: '9',
    section: 'I',
    code: '9',
    title: 'Qurol va uning o‘q-dorilarini ko‘rgazmaga qo‘yishga doir ruxsatnoma',
    percentOfBhm: 100,
    supportsQuantity: false,
  },
  {
    id: '10',
    section: 'I',
    code: '10',
    title: 'Fuqaroviy, mukofot, kolleksiyalash quroli va o‘q-dorilarini O‘zR hududiga olib kirishga doir ruxsatnoma',
    percentOfBhm: 30,
    supportsQuantity: false,
  },
  {
    id: '11',
    section: 'I',
    code: '11',
    title: 'Fuqaroviy, mukofot, kolleksiyalash quroli va o‘q-dorilarini O‘zR hududidan olib chiqishga doir ruxsatnoma',
    percentOfBhm: 30,
    supportsQuantity: false,
  },
  {
    id: '12',
    section: 'I',
    code: '12',
    title: 'Qaytib olib kirish sharti bilan ov/sport/ko‘rgazma qurolini O‘zR hududidan olib chiqishga doir ruxsatnoma',
    percentOfBhm: 40,
    supportsQuantity: false,
  },

  // Section II — Vaqtincha turgan chet el fuqarolari
  {
    id: '13_a',
    section: 'II',
    code: '13.a',
    title: 'Vaqtincha turgan chet el fuqarosi: soyli uzun stvolli o‘qotar qurol (har bir donasi)',
    percentOfBhm: 50,
    supportsQuantity: true,
  },
  {
    id: '13_b',
    section: 'II',
    code: '13.b',
    title: 'Vaqtincha turgan chet el fuqarosi: silliq uzun stvolli o‘qotar qurol (har bir donasi)',
    percentOfBhm: 40,
    supportsQuantity: true,
  },
  {
    id: '13_v',
    section: 'II',
    code: '13.v',
    title: 'Vaqtincha turgan chet el fuqarosi: kombinatsiyalangan uzun stvolli o‘qotar qurol',
    percentOfBhm: 50,
    supportsQuantity: true,
  },
  {
    id: '13_g',
    section: 'II',
    code: '13.g',
    title: 'Vaqtincha turgan chet el fuqarosi: almashtiriladigan soyli stvol (alohida olishda)',
    percentOfBhm: 30,
    supportsQuantity: true,
  },
  {
    id: '13_d',
    section: 'II',
    code: '13.d',
    title: 'Vaqtincha turgan chet el fuqarosi: pnevmatik ov quroli (>7,5 J, >4,5 mm)',
    percentOfBhm: 40,
    supportsQuantity: true,
  },
  {
    id: '13_j',
    section: 'II',
    code: '13.j',
    title: 'Vaqtincha turgan chet el fuqarosi: tig‘li sovuq ov quroli (pichoq, xanjar)',
    percentOfBhm: 20,
    supportsQuantity: true,
  },
  {
    id: '13_z',
    section: 'II',
    code: '13.z',
    title: 'Vaqtincha turgan chet el fuqarosi: tig‘li sovuq sport quroli',
    percentOfBhm: 20,
    supportsQuantity: true,
  },
  {
    id: '13_e',
    section: 'II',
    code: '13.e',
    title: 'Vaqtincha turgan chet el fuqarosi: pnevmatik sport quroli (>3 J)',
    percentOfBhm: 50,
    supportsQuantity: true,
  },
  {
    id: '13_i',
    section: 'II',
    code: '13.i',
    title: 'Vaqtincha turgan chet el fuqarosi: uloqtirish sport quroli',
    percentOfBhm: 20,
    supportsQuantity: true,
  },
  {
    id: '13_k',
    section: 'II',
    code: '13.k',
    title: 'Vaqtincha turgan chet el fuqarosi: signal beruvchi sport quroli',
    percentOfBhm: 20,
    supportsQuantity: true,
  },
  {
    id: '13_m',
    section: 'II',
    code: '13.m',
    title: 'Vaqtincha turgan chet el fuqarosi: o‘zini o‘zi himoya qilish quroli',
    percentOfBhm: 20,
    supportsQuantity: true,
  },
  {
    id: '14',
    section: 'II',
    code: '14',
    title: 'Fuqaroviy qurol va o‘q-dorilarini O‘zR hududidan olib chiqishga doir ruxsatnoma',
    percentOfBhm: 50,
    supportsQuantity: false,
  },

  // Section III
  {
    id: '15',
    section: 'III',
    code: '15',
    title: 'Qaytib olib chiqish sharti bilan ov/sport/ko‘rgazma qurolini O‘zR hududiga olib kirish',
    percentOfBhm: 100,
    supportsQuantity: false,
  },

  // Section IV
  {
    id: '16',
    section: 'IV',
    code: '16',
    title: 'Qurol va o‘q-dorilarni O‘zR hududi orqali tranzit qilishga doir ruxsatnoma',
    percentOfBhm: 100,
    supportsQuantity: false,
  },
];

export function calculateFeeAmount(
  bhmAmount: number,
  percentOfBhm: number,
  mode: FeeActionMode = 'new',
  quantity = 1
): number {
  const safeBhm = Number.isFinite(bhmAmount) && bhmAmount > 0 ? bhmAmount : DEFAULT_BHM_AMOUNT;
  const safeQty = Math.max(1, Math.floor(quantity || 1));
  const multiplier = mode === 'reissue_or_duplicate' ? 0.5 : 1;
  return Math.round(((safeBhm * percentOfBhm) / 100) * multiplier * safeQty);
}

export function formatSom(amount: number): string {
  const rounded = Math.round(amount || 0);
  return `${String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so‘m`;
}

export function formatNumberSpaced(amount: number): string {
  return String(Math.round(amount || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function getFeeModeLabel(mode: FeeActionMode): string {
  switch (mode) {
    case 'new':
      return 'Yangi berish (100%)';
    case 'extend':
      return 'Muddat uzaytirish (100%)';
    case 'reissue_or_duplicate':
      return 'Qayta rasmiylashtirish / Dublikat (50%)';
  }
}

export function findFeeById(id: string): FeeItem | undefined {
  return FEE_SCHEDULE.find((f) => f.id === id);
}
