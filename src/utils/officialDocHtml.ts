import type { HunterRecord, RegistrySettings, WeaponRecord } from '../types';
import { formatSom } from '../data/bhmFees';
import { formatUzbekDatePhrase, formatUzbekDateQuoted, getShortInitials, splitFullName } from './uzbekText';

export function escapeDocHtml(value?: string | number | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapDoc(title: string, extraCss: string, body: string): string {
  return `<!doctype html>
<html lang="uz">
<head>
<meta charset="UTF-8" />
<title>${escapeDocHtml(title)}</title>
<style>
  @page { size: A4 portrait; margin: 16mm 16mm 16mm 20mm; }
  body { font-family: "Times New Roman", Georgia, serif; font-size: 13pt; line-height: 1.48; color: #000; margin: 0; padding: 18px 24px; }
  .indent { text-indent: 34px; text-align: justify; }
  .center { text-align: center; }
  .right { text-align: right; }
  .bold { font-weight: bold; }
  .page-break { page-break-before: always; margin-top: 28px; }
  table { border-collapse: collapse; width: 100%; }
  ${extraCss}
</style>
</head>
<body>${body}</body>
</html>`;
}

export function buildFeeCalculationHtml(params: {
  settings: RegistrySettings;
  hunterName: string;
  hunterPinfl?: string;
  bhmAmount: number;
  lines: Array<{
    code: string;
    title: string;
    percentOfBhm: number;
    modeLabel: string;
    quantity: number;
    amount: number;
  }>;
  totalAmount: number;
  date: string;
}): string {
  const rows = params.lines
    .map(
      (l, i) => `<tr>
        <td style="border:1px solid #444;padding:6px 8px;text-align:center;">${i + 1}</td>
        <td style="border:1px solid #444;padding:6px 8px;text-align:center;">${escapeDocHtml(l.code)}</td>
        <td style="border:1px solid #444;padding:6px 8px;">${escapeDocHtml(l.title)}</td>
        <td style="border:1px solid #444;padding:6px 8px;">${escapeDocHtml(l.modeLabel)}</td>
        <td style="border:1px solid #444;padding:6px 8px;text-align:center;">${l.quantity}</td>
        <td style="border:1px solid #444;padding:6px 8px;text-align:right;font-weight:bold;">${escapeDocHtml(formatSom(l.amount))}</td>
      </tr>`
    )
    .join('');

  return wrapDoc(
    `To'lov hisob-kitobi - ${params.hunterName}`,
    '',
    `
      <div class="center bold" style="font-size:14pt;margin-bottom:6px;">${escapeDocHtml(params.settings.cityOfficeName)}</div>
      <div class="center bold" style="font-size:13pt;margin-bottom:14px;">DAVLAT YIG‘IMLARI HISOB-KITOBI VARAQASI</div>
      <div style="margin-bottom:12px;font-size:11.5pt;">
        <div><strong>Fuqaro:</strong> ${escapeDocHtml(params.hunterName)}${params.hunterPinfl ? ` (JSHSHIR: ${escapeDocHtml(params.hunterPinfl)})` : ''}</div>
        <div><strong>Joriy BHM:</strong> ${escapeDocHtml(formatSom(params.bhmAmount))} &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Sana:</strong> ${escapeDocHtml(params.date)}</div>
      </div>
      <table style="font-size:11pt;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #444;padding:6px 8px;">T/r</th>
            <th style="border:1px solid #444;padding:6px 8px;">Band</th>
            <th style="border:1px solid #444;padding:6px 8px;text-align:left;">Ruxsatnoma / xizmat nomi</th>
            <th style="border:1px solid #444;padding:6px 8px;text-align:left;">Turi</th>
            <th style="border:1px solid #444;padding:6px 8px;">Soni</th>
            <th style="border:1px solid #444;padding:6px 8px;text-align:right;">Summa</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
          <tr>
            <td colspan="5" style="border:1px solid #444;padding:8px;text-align:right;font-weight:bold;">JAMI TO‘LOV SUMMASI:</td>
            <td style="border:1px solid #444;padding:8px;text-align:right;font-weight:bold;font-size:12pt;">${escapeDocHtml(formatSom(params.totalAmount))}</td>
          </tr>
        </tbody>
      </table>
      <div style="margin-top:16px;font-size:10.5pt;color:#333;">
        <div>1) Ruxsatnomaning amal qilish muddatini uzaytirish uni berish uchun nazarda tutilgan tartibda (100%) amalga oshiriladi.</div>
        <div>2) Qayta rasmiylashtirish va dublikat berilganda asosiy summaning yarmi (50%) miqdorida yig‘im undiriladi.</div>
      </div>
    `
  );
}

export function buildMalumotnomaHtml(params: {
  settings: RegistrySettings;
  hunter: HunterRecord;
  recipientTitle: string;
  recipientHead: string;
  refNumber: string;
  docDate: string;
  ownershipStartDateLabel: string;
  tenureText: string;
  priorLegalNotes: string;
  executorLine: string;
}): string {
  const { settings, hunter } = params;
  const weaponsHtml = hunter.weapons
    .map(
      (w) =>
        `<div style="margin-left:24px;"><strong>${escapeDocHtml(w.model)}</strong>, ${escapeDocHtml(w.barrelCount || '1-stvolli')}, ${escapeDocHtml(w.caliber)}, raqami: ${escapeDocHtml(w.serialNumber)}</div>`
    )
    .join('');

  return wrapDoc(
    `Ma'lumotnoma - ${hunter.fullName}`,
    `
      .double-line { border-top: 2px solid #0e7490; border-bottom: 2px solid #15803d; height: 4px; margin: 10px 0 14px; }
    `,
    `
      <div class="center bold" style="font-size:12.5pt;letter-spacing:0.03em;">${escapeDocHtml(settings.ministryHeaderTop)}</div>
      <div class="center bold" style="font-size:11pt;">${escapeDocHtml(settings.regionOfficeName.toUpperCase())}</div>
      <div class="center bold" style="font-size:11pt;">${escapeDocHtml(settings.cityOfficeName.toUpperCase())}</div>
      <div class="center" style="font-size:9.5pt;">${escapeDocHtml(settings.officeAddress)}</div>
      <div class="double-line"></div>

      <table style="margin-bottom:16px;font-size:11.5pt;">
        <tr>
          <td>15/ ${escapeDocHtml(params.refNumber || '_______________')}</td>
          <td class="right">${escapeDocHtml(formatUzbekDateQuoted(params.docDate))}</td>
        </tr>
      </table>

      <div style="margin-left:48%;margin-bottom:22px;font-weight:bold;font-size:12pt;">
        <div>${escapeDocHtml(params.recipientTitle)}</div>
        <div style="margin-top:8px;text-align:right;">${escapeDocHtml(params.recipientHead)}</div>
      </div>

      <div class="center bold" style="font-size:14pt;letter-spacing:0.22em;margin:18px 0 16px;">MA‘LUMOTNOMA</div>

      <p class="indent">
        ${escapeDocHtml(hunter.region)}, ${escapeDocHtml(hunter.district)}, ${escapeDocHtml(hunter.address)}da yashovchi
        ${hunter.workplace ? `${escapeDocHtml(hunter.workplace)}da ishlovchi ` : ''}fuqaro
        <strong>${escapeDocHtml(hunter.fullName)}</strong> o‘qotar ov quroli egasi sifatida ichki ishlar organlari ro‘yxatiga olingan bo‘lib,
        silliq stvolli o‘qotar ov quroliga egalik qilish davri ${escapeDocHtml(params.ownershipStartDateLabel)} kunidan hozirgi kunga qadar
        <strong>${escapeDocHtml(params.tenureText)}</strong>ni tashkil etadi.
      </p>

      <div style="margin:10px 0;">
        <div style="text-indent:34px;margin-bottom:4px;">Egaligidagi qurol ro‘yxati:</div>
        ${weaponsHtml || '<div style="margin-left:24px;">—</div>'}
      </div>

      <p class="indent">
        IIOlarida qoralovchi materiallar, shu jumladan huquqni muhofaza qiluvchi organlarda fuqaroga nisbatan ekstremistik faoliyatning,
        shuningdek shaxslarning hayoti va sog‘ligiga haqiqiy tahdid soluvchi faoliyatning belgilari mavjud bo‘lgan g‘ayriqonuniy harakatlar to‘g‘risidagi ma’lumotlar mavjud emas.
        Ma’muriy va jinoiy javobgarlikka tortilmagan.
      </p>
      ${
        params.priorLegalNotes.trim()
          ? `<p class="indent">${escapeDocHtml(params.priorLegalNotes.trim())}</p>`
          : ''
      }
      <p style="text-indent:34px;">Yaqin qarindoshlari va qo‘shnilari tomonidan ham salbiy e’tiroz bildirilmagan.</p>

      <table style="margin-top:42px;font-weight:bold;font-size:12pt;">
        <tr>
          <td style="width:55%;">Bo‘lim boshlig‘i<br/>${escapeDocHtml(settings.chiefRank)}</td>
          <td class="right" style="vertical-align:bottom;">${escapeDocHtml(settings.chiefName)}</td>
        </tr>
      </table>

      <div style="margin-top:38px;font-size:10pt;font-weight:bold;">
        <div>Ijrochi: ${escapeDocHtml(params.executorLine)}</div>
      </div>
    `
  );
}

export function buildDalolatnomaHtml(params: {
  settings: RegistrySettings;
  hunter: HunterRecord;
  weapon?: WeaponRecord;
  docDate: string;
  inspectorLine: string;
  participants: string;
  windowBars: string;
  doorStrength: string;
  wallFloorStrength: string;
  alarmConnected: string;
  safeStorage: string;
  docsStatus: string;
  defects: Array<{ issue: string; suggestion: string; deadline: string }>;
  previousResult: string;
  decision: string;
}): string {
  const { settings, hunter, weapon } = params;
  const defectRows = Array.from({ length: Math.max(5, params.defects.length) })
    .map((_, idx) => {
      const d = params.defects[idx];
      return `<tr>
        <td style="border:1px solid #222;padding:6px;text-align:center;width:36px;">${idx + 1}</td>
        <td style="border:1px solid #222;padding:6px;">${escapeDocHtml(d?.issue || '')}</td>
        <td style="border:1px solid #222;padding:6px;">${escapeDocHtml(d?.suggestion || '')}</td>
        <td style="border:1px solid #222;padding:6px;width:110px;">${escapeDocHtml(d?.deadline || '')}</td>
      </tr>`;
    })
    .join('');

  return wrapDoc(
    `Dalolatnoma - ${hunter.fullName}`,
    '',
    `
      <div class="center bold" style="font-size:14pt;letter-spacing:0.16em;">DALOLATNOMA</div>
      <div class="center" style="font-size:12pt;margin-bottom:16px;">${escapeDocHtml(settings.departmentName)} nazorat-litsenziyalash tizimining tekshiruvi.</div>

      <table style="margin-bottom:14px;">
        <tr>
          <td>${escapeDocHtml(formatUzbekDateQuoted(params.docDate))}</td>
          <td class="right">${escapeDocHtml(settings.cityName)}</td>
        </tr>
      </table>

      <p>Men (biz): <strong>${escapeDocHtml(params.inspectorLine)}</strong></p>
      <p>Tekshiruvda qatnashuvchilar: ${escapeDocHtml(params.participants || '________________________________________________')}</p>
      <p>Tekshiruvdagi shaxs (ov quroli bor shaxsning F.I.Sh va yashash manzili): <strong>${escapeDocHtml(hunter.fullName)}</strong>, ${escapeDocHtml(hunter.region)}, ${escapeDocHtml(hunter.district)}, ${escapeDocHtml(hunter.address)}</p>

      <div style="margin-top:12px;">
        <strong>Tekshiruv natijasida:</strong>
        <p>1. Saqlashda mavjud bo‘lgan qurol: <strong>${escapeDocHtml(hunter.weapons.map((w) => `${w.type} ${w.model} (${w.caliber}, ${w.barrelCount || '1-stvolli'}, raqami: ${w.serialNumber})`).join('; '))}</strong></p>
        <p>2. Ruxsatnoma raqami: <strong>${escapeDocHtml(weapon ? `${weapon.permitSeries} ${weapon.permitNumber}` : '—')}</strong>, berilgan: <strong>${escapeDocHtml(weapon?.issuedDate || '—')}</strong>, amal qilish muddati: <strong>${escapeDocHtml(weapon?.expiryDate || '—')}</strong> gacha.<br/>
        Javobgar shaxs: <strong>${escapeDocHtml(hunter.fullName)}</strong></p>
        <p>3. Saqlash joyi: ${escapeDocHtml(weapon?.storageAddress || hunter.address)}<br/>
        Derazalarning temir panjara bilan qoplanganligi: <strong>${escapeDocHtml(params.windowBars)}</strong>; eshikning mustahkamligi: <strong>${escapeDocHtml(params.doorStrength)}</strong>; devor va polning mustahkamligi: <strong>${escapeDocHtml(params.wallFloorStrength)}</strong>; xonaning tashvishgohga ulanganligi yoki qo‘riqlash bo‘limiga topshirilishi: <strong>${escapeDocHtml(params.alarmConnected)}</strong>; qurol-aslahalarning seyfda saqlanishi: <strong>${escapeDocHtml(params.safeStorage)}</strong>.</p>
        <p>4. Tekshiruv davomida hujjatlarining borligi va saqlanish holati: ${escapeDocHtml(params.docsStatus)}</p>
      </div>

      <div style="margin-top:12px;">
        <p><strong>5. Saqlashda yo‘l qo‘yilgan kamchiliklar va ularni bartaraf etish muddati:</strong></p>
        <table style="font-size:11pt;margin-top:6px;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="border:1px solid #222;padding:6px;">T/r</th>
              <th style="border:1px solid #222;padding:6px;">Tekshiruv davomida aniqlangan kamchiliklar</th>
              <th style="border:1px solid #222;padding:6px;">Kamchiliklarni bartaraf etish bo‘yicha takliflar</th>
              <th style="border:1px solid #222;padding:6px;">Bajarish muddati</th>
            </tr>
          </thead>
          <tbody>${defectRows}</tbody>
        </table>
      </div>

      <p style="margin-top:14px;">6. Oldingi tekshiruv ishlarining bajarilish natijalari: ${escapeDocHtml(params.previousResult || '________________________________________________')}</p>
      <p>7. Tekshiruv qarori: ${escapeDocHtml(params.decision || '________________________________________________')}</p>

      <table style="margin-top:26px;">
        <tr>
          <td style="width:45%;">Tekshiruvchilar imzosi:</td>
          <td>1. _____________ &nbsp; __________________<br/>2. _____________ &nbsp; __________________<br/>3. _____________ &nbsp; __________________</td>
        </tr>
      </table>

      <div style="margin-top:24px;">
        Dalolatnoma nusxasini oldim: ___________________ / ${escapeDocHtml(hunter.fullName)} / &nbsp;&nbsp; ${escapeDocHtml(formatUzbekDateQuoted(params.docDate))}
      </div>
    `
  );
}

export function buildRasmiyOgohlantirishHtml(params: {
  settings: RegistrySettings;
  hunter: HunterRecord;
  docDate: string;
}): string {
  const block = `
    <div style="padding:18px 8px 26px;border-bottom:1px dashed #94a3b8;margin-bottom:24px;">
      <div class="center bold" style="font-size:14pt;letter-spacing:0.06em;margin-bottom:16px;">RASMIY OGOHLANTIRISH</div>
      <p class="indent">
        Menga ${escapeDocHtml(params.settings.departmentName)} xodimlari tomonidan o‘zimga tegishli bo‘lgan ov qurolidan foydalanish,
        olib yurish, saqlash qoidalariga rioya qilishim, birovga bermasligim, qarovsiz qoldirmasligim, ovchilik badallarini o‘z vaqtida
        to‘lab borishim, ov qurolini belgilangan tartibda temir seyfda saqlashim, spirtli ichimlik iste’mol qilmasligim hamda
        <strong>O‘zbekiston Respublikasi Vazirlar Mahkamasining 2021-yil 810-sonli Qarori</strong> va <strong>O‘zbekiston Respublikasining 2022-yil 31-maydagi «Qurol» to‘g‘risidagi Qonuniga</strong>
        amal qilishim to‘g‘risida rasman ogohlantirildim. ________________ (imzo)
      </p>
      <table style="margin-top:26px;">
        <tr>
          <td style="width:45%;text-align:center;">___________________<br/><span style="font-size:9.5pt;">(imzo)</span></td>
          <td style="width:55%;text-align:center;"><strong>${escapeDocHtml(params.hunter.fullName)}</strong><br/><span style="font-size:9.5pt;">(F.I.Sh)</span></td>
        </tr>
      </table>
      <div class="right" style="margin-top:16px;font-size:11.5pt;">${escapeDocHtml(formatUzbekDateQuoted(params.docDate))}</div>
    </div>
  `;

  return wrapDoc(
    `Rasmiy ogohlantirish - ${params.hunter.fullName}`,
    '',
    `${block}${block}`
  );
}

export function buildRoxPermitHtml(params: {
  settings: RegistrySettings;
  hunter: HunterRecord;
  permitNumber: string;
  issuedDate: string;
  expiryDate: string;
  weapons: WeaponRecord[];
}): string {
  const { settings, hunter } = params;
  const rows = [0, 1]
    .map((idx) => {
      const w = params.weapons[idx];
      return `<tr>
        <td style="border:1px solid #000;padding:4px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #000;padding:4px;">${w ? `${escapeDocHtml(w.model)} (${escapeDocHtml(w.barrelCount || '1-stvolli')})` : ''}</td>
        <td style="border:1px solid #000;padding:4px;text-align:center;">${w ? escapeDocHtml(w.caliber) : ''}</td>
        <td style="border:1px solid #000;padding:4px;text-align:center;">${w ? escapeDocHtml(w.manufactureYear) : ''}</td>
        <td style="border:1px solid #000;padding:4px;text-align:center;">${w ? `${escapeDocHtml(w.serialNumber)}` : ''}</td>
      </tr>`;
    })
    .join('');

  const extBox = `
    <td style="border:1px solid #000;padding:10px;width:48%;vertical-align:top;font-size:10pt;">
      <div>${escapeDocHtml(params.permitNumber || '_______')}-son ruxsatnomaning amal qilish muddati</div>
      <div style="margin:10px 0;">20__ yil «___» ___________ gacha uzaytirildi.</div>
      <div style="margin-top:16px;">Boshliq ____________ &nbsp; ____________</div>
      <div style="font-size:8.5pt;margin-left:56px;">(imzo) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (F.I.Sh)</div>
      <div style="margin-top:12px;">M.O‘.</div>
    </td>
  `;

  return wrapDoc(
    `ROX Ruxsatnoma - ${hunter.fullName}`,
    '',
    `
      <table style="margin-bottom:18px;">
        <tr>
          <td style="border:2px solid #000;padding:10px;width:49%;vertical-align:top;font-size:10pt;">
            <div class="center bold" style="text-decoration:underline;">${escapeDocHtml(settings.cityOfficeName)}</div>
            <div class="center bold" style="font-size:9.5pt;margin:4px 0;">Fuqaroviy silliq stvolli ov qurolini saqlash va olib yurishga doir</div>
            <div class="center bold" style="font-size:11.5pt;margin-bottom:8px;">RUXSATNOMA</div>
            <table>
              <tr>
                <td style="width:62px;height:78px;border:1px solid #000;text-align:center;font-size:8pt;color:#666;">3×4<br/>foto</td>
                <td style="padding-left:8px;vertical-align:top;">
                  <div>Berildi: <strong style="text-decoration:underline;">${escapeDocHtml(hunter.fullName)}</strong></div>
                  <div style="margin-top:6px;">Yashash manzili: <span style="text-decoration:underline;">${escapeDocHtml(hunter.address)}</span></div>
                </td>
              </tr>
            </table>
            <div style="margin-top:10px;font-weight:bold;">Ruxsatnoma raqami: ${escapeDocHtml(params.permitNumber)}</div>
            <div>Berilgan sana: ${escapeDocHtml(formatUzbekDateQuoted(params.issuedDate))}</div>
          </td>
          <td style="width:2%;"></td>
          <td style="border:2px solid #000;padding:10px;width:49%;vertical-align:top;font-size:9.5pt;">
            <table style="font-size:8.5pt;">
              <thead>
                <tr>
                  <th style="border:1px solid #000;padding:3px;">T/r</th>
                  <th style="border:1px solid #000;padding:3px;">Qurol turi, xili va modeli</th>
                  <th style="border:1px solid #000;padding:3px;">Kalibri</th>
                  <th style="border:1px solid #000;padding:3px;">Yili</th>
                  <th style="border:1px solid #000;padding:3px;">Seriya va raqami</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
            <div style="margin-top:8px;text-align:justify;">
              Ruxsatnoma egasi ko‘rsatib o‘tilgan qurol va uning o‘q-dorilarini doimiy yashash joyi bo‘yicha saqlash va O‘zbekiston Respublikasi hududi bo‘ylab tashish va olib yurish huquqiga ega.
            </div>
            <div style="margin-top:6px;font-weight:bold;">Amal qilish muddati: ${escapeDocHtml(formatUzbekDateQuoted(params.expiryDate))} gacha</div>
            <div style="margin-top:10px;">Boshliq ____________ &nbsp; <strong>${escapeDocHtml(settings.chiefName)}</strong></div>
            <div>M.O‘.</div>
          </td>
        </tr>
      </table>

      <div class="bold" style="font-size:10.5pt;margin:14px 0 8px;">Uzaytirish varaqchalari:</div>
      <table style="border-spacing:6px;border-collapse:separate;">
        <tr>${extBox}${extBox}</tr>
        <tr>${extBox}${extBox}</tr>
        <tr>${extBox}${extBox}</tr>
      </table>
    `
  );
}

export function buildQurolCardHtml(params: {
  settings: RegistrySettings;
  hunter: HunterRecord;
  weapon: WeaponRecord;
  issuerCode: string;
}): string {
  const { settings, hunter, weapon } = params;
  const { surname, firstName, patronymic } = splitFullName(hunter.fullName);
  const passportMatch = (hunter.passportSeriesNumber || '').match(/^([A-Z]+)\s*(\d.*)$/i);
  const passSer = passportMatch ? passportMatch[1] : hunter.passportSeriesNumber;
  const passNum = passportMatch ? passportMatch[2] : '';

  const renderCard = (copyLabel: string) => `
    <div style="border:2px solid #000;margin-bottom:22px;font-size:9.5pt;">
      <table style="width:100%;">
        <tr>
          <td rowspan="13" style="width:32px;border-right:2px solid #000;writing-mode:vertical-rl;transform:rotate(180deg);text-align:center;font-weight:bold;font-size:8pt;padding:6px;">
            AXBOROT-QIDIRUV KARTOCHKASI (QUROL-A+K) · ${escapeDocHtml(copyLabel)}
          </td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;"><strong>HUDUD</strong></td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(settings.cityName.toUpperCase())}</strong></td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;"><strong>FAMILIYA</strong></td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(surname.toUpperCase())}</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">ISMI</td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(firstName.toUpperCase())}</strong></td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">SHARIFI</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(patronymic.toUpperCase())}</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">TUG‘ILGAN KUNI</td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">${escapeDocHtml(hunter.birthDate)}</td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">PASPORT</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(passSer)} ${escapeDocHtml(passNum)}</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">TUG‘ILGAN JOYI</td>
          <td colspan="3" style="border-bottom:1px solid #000;padding:3px 6px;">${escapeDocHtml(hunter.birthPlace || `${hunter.region}, ${hunter.district}`)}</td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">MANZILI</td>
          <td colspan="3" style="border-bottom:1px solid #000;padding:3px 6px;">${escapeDocHtml(hunter.region)}, ${escapeDocHtml(hunter.district)}, ${escapeDocHtml(hunter.address)}</td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">QUROL TURI</td>
          <td colspan="2" style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">${escapeDocHtml(weapon.type)} (miltiq–1, karabin–2, pistolet–4, boshqa–7)</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;text-align:center;"><strong>09</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">ISHLAB CHIQ. DAVLATI</td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(weapon.manufacturerCountry || 'ROSSIYA')}</strong></td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">RUSUMI, MODELI</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(weapon.model)}</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">SERIYA / RAQAMI</td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(weapon.serialNumber)}</strong></td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">KALIBR / STVOL</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(weapon.caliber)} · ${escapeDocHtml(weapon.barrelCount || '1-stvolli')} · ${escapeDocHtml(weapon.manufactureYear)}</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">ISHLAB CHIQARUVCHI</td>
          <td colspan="2" style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">Kod: <strong>${escapeDocHtml(weapon.manufacturerOrigin || '1')}</strong> (1–mahalliy/MDH, 2–xorijiy)</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;text-align:center;"><strong>17</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">QUROL MAQSADI</td>
          <td colspan="2" style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">Kod: <strong>${escapeDocHtml(weapon.weaponPurposeCode || '3')}</strong> (1–jangovar, 2–sport, 3–ov quroli, 4–o‘quv)</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;text-align:center;"><strong>18</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">EGALIK HUQUQI</td>
          <td colspan="2" style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">Kod: <strong>${escapeDocHtml(weapon.ownershipRightCode || '4')}</strong> (1–shaxsiy, 4–ovchilik huquqi bilan)</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;text-align:center;"><strong>19</strong></td>
        </tr>
        <tr>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">BERILDI / MUDDATI</td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;"><strong>${escapeDocHtml(weapon.issuedDate)} — ${escapeDocHtml(weapon.expiryDate)}</strong></td>
          <td style="border-bottom:1px solid #000;border-right:1px solid #000;padding:3px 6px;">BERGAN IIB</td>
          <td style="border-bottom:1px solid #000;padding:3px 6px;">${escapeDocHtml(settings.cityOfficeName)} (${escapeDocHtml(params.issuerCode || 'A-1')})</td>
        </tr>
        <tr>
          <td colspan="2" style="padding:6px;">To‘ldirdi: <strong>${escapeDocHtml(settings.inspectorRankTitle)}</strong></td>
          <td colspan="2" style="padding:6px;">Boshliq: <strong>${escapeDocHtml(settings.chiefName)}</strong></td>
        </tr>
      </table>
    </div>
  `;

  return wrapDoc(
    `QUROL-A+K - ${hunter.fullName}`,
    '',
    `
      <div class="right" style="font-family:monospace;font-size:9pt;">(((111999;</div>
      ${renderCard('1-NUSXA')}
      ${renderCard('2-NUSXA')}
      <div class="right" style="font-family:monospace;font-size:9pt;">)))</div>
    `
  );
}

export function buildBallistikaQarorHtml(params: {
  settings: RegistrySettings;
  docDate: string;
  inspectorLine: string;
  inspectorName: string;
  registryBook: string;
  regDate: string;
  regNumber: string;
  citizenName: string;
  citizenAddress: string;
  eventName: string;
  incidentDate: string;
  incidentTime: string;
  circumstanceText: string;
  itemDescription: string;
  expertiseType: 'ballistika' | 'electroshock';
  includeCoverLetter: boolean;
}): string {
  const { settings } = params;
  const isElectro = params.expertiseType === 'electroshock';
  const title = isElectro
    ? '«Elektr ta’sirli qurollar ekspertizasini tayinlash to‘g‘risida»'
    : 'Ballistika ekspertizasini tayinlash to‘g‘risida';

  const qBlock = isElectro
    ? `
      <p style="margin-left:24px;">A) Taqdim etilgan ${escapeDocHtml(params.itemDescription)} qanday qurollar turkumiga kiradi?</p>
      <p style="margin-left:24px;">B) Taqdim etilgan ${escapeDocHtml(params.itemDescription)} yaroqlimi?</p>
      <p style="margin-left:24px;">V) U qachon, qayerda va qanday usul bilan ishlab chiqarilgan (sanoat yoki qo‘lbola usulda)?</p>
    `
    : `
      <p style="margin-left:24px;">A) Fuqaro ${escapeDocHtml(params.citizenName)}dan olingan ${escapeDocHtml(params.itemDescription)} otishga, ishlatishga yaroqlimi yoki yaroqsizmi?</p>
      <p style="margin-left:24px;">B) Daliliy ashyo sifatida olingan ${escapeDocHtml(params.itemDescription)}ning nomi va rusumi, ishlab chiqarilgan joyi va yili, raqami hamda qanday holatlarda va nima maqsadda qo‘llanilishi mumkinligi haqida xulosada aniq bayon qilib o‘tilsin?</p>
    `;

  const coverLetter = params.includeCoverLetter
    ? `
      <div class="page-break"></div>
      ${[1, 2]
        .map(
          () => `
        <div style="margin-bottom:36px;padding-bottom:24px;border-bottom:1px dashed #999;">
          <div style="margin-left:52%;font-weight:bold;margin-bottom:14px;">
            <div>${escapeDocHtml(settings.expertOfficeName)}</div>
            <div style="margin-top:6px;">${escapeDocHtml(settings.expertName)}ga</div>
          </div>
          <p class="indent">
            ${escapeDocHtml(settings.cityOfficeName)} xodimlari tomonidan o‘tkazilayotgan «${escapeDocHtml(params.eventName)}» tezkor-profilaktik tadbirlari davomida
            ${escapeDocHtml(formatUzbekDatePhrase(params.incidentDate))} kuni soat taxminan ${escapeDocHtml(params.incidentTime)}larda
            ${escapeDocHtml(params.citizenAddress)}da yashovchi fuqaro ${escapeDocHtml(params.citizenName)}ga oid ${escapeDocHtml(params.itemDescription)}
            xolislar ishtirokida hujjatlashtirilib olinib, ekspertiza o‘tkazish uchun sizga yuborilmoqda.
          </p>
          <p class="indent"><strong>Ilova:</strong> oq rangli qopda muhrlangan holda ${escapeDocHtml(params.itemDescription)}. 1 varaqda ekspertiza tayinlash to‘g‘risida qaror nusxasi.</p>
          <table style="margin-top:20px;font-weight:bold;">
            <tr>
              <td>${escapeDocHtml(settings.cityOfficeName)} boshlig‘i<br/>${escapeDocHtml(settings.chiefRank)}</td>
              <td class="right" style="vertical-align:bottom;">${escapeDocHtml(settings.chiefName)}</td>
            </tr>
          </table>
        </div>`
        )
        .join('')}
    `
    : '';

  return wrapDoc(
    `Qaror - ${params.citizenName}`,
    '',
    `
      <div style="margin-left:56%;text-align:center;font-weight:bold;margin-bottom:16px;">
        <div>«T A S D I Q L A Y M A N»</div>
        <div>${escapeDocHtml(settings.cityOfficeName)} boshlig‘i</div>
        <div>${escapeDocHtml(settings.chiefRank)} ${escapeDocHtml(settings.chiefName)}</div>
        <div style="margin-top:6px;">${escapeDocHtml(params.docDate.slice(0, 4))} yil «___» ____________</div>
      </div>

      <div class="center bold" style="font-size:14pt;letter-spacing:0.18em;">Q A R O R</div>
      <div class="center bold" style="margin-bottom:12px;">${escapeDocHtml(title)}</div>

      <table style="margin-bottom:12px;">
        <tr>
          <td>${escapeDocHtml(formatUzbekDateQuoted(params.docDate))}</td>
          <td class="right">${escapeDocHtml(settings.cityName)}</td>
        </tr>
      </table>

      <p class="indent">
        Men, ${escapeDocHtml(params.inspectorLine)}, ${escapeDocHtml(settings.cityOfficeName)} navbatchilik qismidagi ${escapeDocHtml(params.registryBook)}ga
        ${escapeDocHtml(formatUzbekDatePhrase(params.regDate))} kuni ${escapeDocHtml(params.regNumber)}-raqam bilan qayd etilgan bildirgi asosida
        fuqaro ${escapeDocHtml(params.citizenName)}ga nisbatan to‘plangan hujjatlar bilan tanishib chiqib quyidagilarni,
      </p>

      <div class="center bold" style="letter-spacing:0.14em;margin:10px 0;">A N I Q L A D I M:</div>
      <p class="indent">
        ${escapeDocHtml(settings.cityOfficeName)} xodimlari tomonidan o‘tkazilayotgan «${escapeDocHtml(params.eventName)}» profilaktik tadbirlari davomida
        ${escapeDocHtml(formatUzbekDatePhrase(params.incidentDate))} kuni soat taxminan ${escapeDocHtml(params.incidentTime)}larda
        ${escapeDocHtml(params.citizenAddress)}da yashovchi fuqaro ${escapeDocHtml(params.citizenName)} ${escapeDocHtml(params.circumstanceText)}
        ${escapeDocHtml(params.itemDescription)} xolislar ishtirokida bayonnoma tuzilib hujjatlashtirilib olingan.
      </p>
      <p class="indent">
        Endilikda, surishtiruv davomida fuqaro ${escapeDocHtml(params.citizenName)}dan olingan ${escapeDocHtml(params.itemDescription)}ni
        otishga, ishlatishga yaroqli yoki yaroqsizligini aniqlash maqsadida ekspertiza tayinlash lozim bo‘ladi.
      </p>
      <p class="indent">Yuqoridagilarga asoslanib, O‘zbekiston Respublikasi JPKning 172, 173, 174, 175, 180-moddalari qo‘llanib,</p>

      <div class="center bold" style="letter-spacing:0.14em;margin:10px 0;">Q A R O R &nbsp; Q I L D I M:</div>
      <p class="indent">1. Ushbu holat yuzasidan ${isElectro ? 'elektr ta’sirli qurollar' : 'ballistika'} ekspertizasi o‘tkazish tayinlansin, ekspertizani o‘tkazish ${escapeDocHtml(settings.expertOfficeName)} ${escapeDocHtml(settings.expertName)} zimmasiga yuklatilsin.</p>
      <p class="indent">2. Ekspert oldiga quyidagi savollar qo‘yilsin:</p>
      ${qBlock}
      <p class="indent">3. Ekspert ixtiyoriga fuqaro ${escapeDocHtml(params.citizenName)}dan daliliy ashyo sifatida olingan ${escapeDocHtml(params.itemDescription)} muhrlangan holda yuborilsin.</p>

      <table style="margin-top:34px;font-weight:bold;">
        <tr>
          <td style="width:60%;">${escapeDocHtml(params.inspectorLine)}</td>
          <td class="right" style="vertical-align:bottom;">${escapeDocHtml(params.inspectorName)}</td>
        </tr>
      </table>

      ${coverLetter}
    `
  );
}

export function buildBildirgiHtml(params: {
  settings: RegistrySettings;
  docDate: string;
  investigatorTitle: string;
  investigatorName: string;
  citizenName: string;
  citizenAddress: string;
  eventName: string;
  itemDescription: string;
  senderTitle: string;
  senderName: string;
  republicCheckNote?: string;
}): string {
  const { settings } = params;
  return wrapDoc(
    `Bildirgi - ${params.citizenName}`,
    '',
    `
      <div style="margin-left:52%;font-weight:bold;margin-bottom:24px;">
        <div>${escapeDocHtml(settings.cityOfficeName)} boshlig‘i</div>
        <div>${escapeDocHtml(settings.chiefRank)}</div>
        <div style="margin-top:8px;text-align:right;">${escapeDocHtml(settings.chiefName)}ga</div>
      </div>

      <div class="center bold" style="font-size:14pt;letter-spacing:0.2em;margin:18px 0;">B I L D I R G I</div>
      <p class="indent">
        Ushbu orqali Sizga shuni yozib ma’lum qilamanki, ${escapeDocHtml(settings.cityName)} hududida «${escapeDocHtml(params.eventName)}» keng qamrovli tezkor profilaktik tadbiri davomida
        ${escapeDocHtml(params.citizenAddress)}da yashovchi fuqaro <strong>${escapeDocHtml(params.citizenName)}</strong> tomonidan hech qanday hujjatlari bo‘lmagan
        <strong>${escapeDocHtml(params.itemDescription)}</strong> ixtiyoriy ravishda IIBga topshirganligi sababli, Sizdan IIB TB Navbatchilik qismida mavjud bo‘lgan tezkor ma’lumotlar bo‘limi bazasida
        ro‘yxatga olingan yoki olinmagan, olingan bo‘lsa qaysi tashkilot yoki fuqaro nomiga qachon olinganligi hamda yo‘qotilgan, o‘g‘irlangan va topilgan qurollar orasida turish-turmasligi to‘g‘risida ma’lumot olishga ruxsat berishingizni so‘rayman.
      </p>

      <table style="margin-top:34px;font-weight:bold;">
        <tr>
          <td>${escapeDocHtml(params.senderTitle)}</td>
          <td class="right">${escapeDocHtml(params.senderName)}</td>
        </tr>
      </table>
      <div style="margin-top:16px;">${escapeDocHtml(formatUzbekDateQuoted(params.docDate))}</div>

      <div class="page-break"></div>

      <div style="margin-left:52%;font-weight:bold;margin-bottom:28px;">
        <div>${escapeDocHtml(params.investigatorTitle)}</div>
        <div style="margin-top:8px;text-align:right;">${escapeDocHtml(params.investigatorName)}</div>
      </div>

      <p class="indent">
        ${escapeDocHtml(params.citizenAddress)}da yashovchi fuqaro <strong>${escapeDocHtml(params.citizenName)}</strong> tomonidan hech qanday hujjatlari bo‘lmagan
        <strong>${escapeDocHtml(params.itemDescription)}</strong> IIB TB Navbatchilik qismida mavjud bo‘lgan tezkor ma’lumotlar bo‘limi bazasidan tekshirilganida,
        ushbu qurol hech qanday ro‘yxatga olinmagan, hech qaysi tashkilot yoki fuqaro nomiga rasmiylashtirilmagan hamda yo‘qotilgan, o‘g‘irlangan va topilgan qurollar orasidan chiqmaganligini ma’lum qilamiz.
      </p>
      ${
        params.republicCheckNote
          ? `<p class="indent" style="font-style:italic;font-size:11.5pt;"><strong>Izoh:</strong> ${escapeDocHtml(params.republicCheckNote)}</p>`
          : ''
      }

      <table style="margin-top:36px;font-weight:bold;">
        <tr>
          <td>${escapeDocHtml(params.senderTitle)}</td>
          <td class="right">${escapeDocHtml(params.senderName)}</td>
        </tr>
      </table>
      <div style="margin-top:16px;">${escapeDocHtml(formatUzbekDateQuoted(params.docDate))}</div>
    `
  );
}

export function buildExtendedApplicationHtml(params: {
  recipientTitle: string;
  recipientHead: string;
  hunter: HunterRecord;
  birthYear: string;
  applicationDate: string;
  title: string;
  bodyText: string;
  secondParagraph?: string;
  feeSummaryLine?: string;
  attachments: string[];
  includeDocsChecklist?: boolean;
  includeWarningFooter?: boolean;
  settings: RegistrySettings;
}): string {
  const { hunter } = params;
  const shortName = getShortInitials(hunter.fullName);

  const checklistHtml = params.includeDocsChecklist
    ? `<div style="margin-top:20px;border-top:1px solid #cbd5e1;padding-top:12px;">
         <div class="bold" style="margin-bottom:6px;">Ruxsatnoma olish uchun taqdim qilinadigan hujjatlar:</div>
         <ol style="margin:0;padding-left:22px;font-size:11.5pt;">
           ${params.attachments.map((a) => `<li style="margin-bottom:3px;">${escapeDocHtml(a)}</li>`).join('')}
         </ol>
       </div>`
    : '';

  const feeHtml = params.feeSummaryLine
    ? `<div style="margin:14px 0;padding:8px 12px;border:1px solid #64748b;font-size:11pt;background:#f8fafc;">
         <strong>Avtomatik hisoblangan davlat yig‘imi (BHM asosida):</strong> ${escapeDocHtml(params.feeSummaryLine)}
       </div>`
    : '';

  const warningHtml = params.includeWarningFooter
    ? `<div style="margin-top:28px;border-top:1px solid #94a3b8;padding-top:14px;">
         <div class="center bold" style="font-size:12pt;margin-bottom:8px;">RASMIY OGOHLANTIRISH</div>
         <p class="indent" style="font-size:11pt;">
           Menga ${escapeDocHtml(params.settings.departmentName)} xodimlari tomonidan o‘zimga tegishli bo‘lgan ov qurolidan foydalanish, olib yurish, saqlash qoidalariga rioya qilishim, birovga bermasligim, qarovsiz qoldirmasligim, ovchilik badallarini o‘z vaqtida to‘lab borishim, ov qurolini belgilangan tartibda temir seyfda saqlashim, spirtli ichimlik iste’mol qilmasligim to‘g‘risida rasman ogohlantirildim.
         </p>
         <table style="margin-top:18px;font-size:11pt;">
           <tr><td>_________________ (imzo)</td><td class="right"><strong>${escapeDocHtml(hunter.fullName)}</strong></td></tr>
         </table>
       </div>`
    : '';

  return wrapDoc(
    `${params.title} - ${hunter.fullName}`,
    '',
    `
      <div style="margin-left:48%;margin-bottom:26px;font-weight:bold;font-size:12pt;">
        <div>${escapeDocHtml(params.recipientTitle)}</div>
        <div style="margin:8px 0 12px;text-align:right;">${escapeDocHtml(params.recipientHead)}</div>
        <div style="font-weight:normal;">
          ${escapeDocHtml(hunter.region)}, ${escapeDocHtml(hunter.district)}, ${escapeDocHtml(hunter.address)}da yashovchi fuqaro
          ${params.birthYear ? `${escapeDocHtml(params.birthYear)} y.t. ` : ''}<strong>${escapeDocHtml(hunter.fullName)}</strong> tomonidan<br/>
          Tel: ${escapeDocHtml(hunter.phone)}
        </div>
      </div>

      <div class="center bold" style="font-size:14pt;letter-spacing:0.2em;margin:22px 0 18px;">A R I Z A</div>

      <p class="indent">${escapeDocHtml(params.bodyText)}</p>
      ${params.secondParagraph ? `<p class="indent">${escapeDocHtml(params.secondParagraph)}</p>` : ''}
      ${feeHtml}

      <table style="margin-top:34px;">
        <tr>
          <td>${escapeDocHtml(formatUzbekDateQuoted(params.applicationDate))}</td>
          <td class="right">________________ &nbsp; <strong>${escapeDocHtml(shortName)}</strong></td>
        </tr>
      </table>

      ${checklistHtml}
      ${warningHtml}
    `
  );
}

export const DEFAULT_NEW_WEAPON_ATTACHMENTS = [
  'Fuqaroning qurolni ro‘yxatga olish (ROX) to‘g‘risidagi arizasi — 1 varaq.',
  'Qurol sotib olinganligi haqidagi do‘kon hisob-fakturasi / cheki (dublikati) — 1 nusxa.',
  'Qurolning zavod pasporti (sertifikati) nusxasi — 1 nusxa.',
  'Qurol sotib olishga berilgan ruxsatnomaning qolgan qismi — 1 varaq.',
  'Fuqaro pasporti / ID kartasi nusxasi — 1 nusxa.',
  'Ovchilik guvohnomasi nusxasi — 1 nusxa.',
  '086/u shaklidagi tibbiy ma’lumotnoma nusxasi — 1 varaq.',
  'Yashash joyida seyf mavjudligi bo‘yicha dalolatnoma — 1 varaq.',
  'Davlat yig‘imi (BHM asosida) to‘langanligi haqidagi kvitansiya — 1 nusxa.',
  'QUROL-A+K axborot-qidiruv kartochkasi (2 nusxa) va 3×4 sm rasm (2 dona).',
];

export interface RegionRegistrationLetterParams {
  settings: RegistrySettings;
  hunter: HunterRecord;
  weapon?: WeaponRecord;
  recipientTitle: string;
  recipientHead: string;
  refNumber: string;
  docDate: string;
  shopOrOrigin: string;
  invoiceInfo: string;
  purchasePermitInfo: string;
  feeSummaryLine?: string;
  attachments: string[];
  executorLine: string;
  extraNotes?: string;
}

export function renderRegionRegistrationLetterBody(params: RegionRegistrationLetterParams): string {
  const { settings, hunter, weapon } = params;
  const weaponRow = weapon
    ? `<tr>
        <td style="border:1px solid #222;padding:5px 6px;text-align:center;">1</td>
        <td style="border:1px solid #222;padding:5px 6px;">${escapeDocHtml(weapon.type)}</td>
        <td style="border:1px solid #222;padding:5px 6px;"><strong>${escapeDocHtml(weapon.model)}</strong></td>
        <td style="border:1px solid #222;padding:5px 6px;text-align:center;">${escapeDocHtml(weapon.caliber)}</td>
        <td style="border:1px solid #222;padding:5px 6px;text-align:center;">${escapeDocHtml(weapon.barrelCount || '1-stvolli')}</td>
        <td style="border:1px solid #222;padding:5px 6px;text-align:center;">${escapeDocHtml(weapon.manufactureYear || '—')}</td>
        <td style="border:1px solid #222;padding:5px 6px;text-align:center;"><strong>${escapeDocHtml(weapon.serialNumber || '—')}</strong></td>
        <td style="border:1px solid #222;padding:5px 6px;text-align:center;">${escapeDocHtml(weapon.manufacturerCountry || '—')}</td>
      </tr>`
    : `<tr>
        <td colspan="8" style="border:1px solid #222;padding:6px;text-align:center;">Yangi sotib olingan ov quroli ma’lumotlari ko‘rsatilmagan</td>
      </tr>`;

  const attachmentsList = params.attachments.filter((item) => item.trim());
  const attachmentsHtml = attachmentsList.length
    ? `<ol style="margin:4px 0 0;padding-left:22px;font-size:11pt;">
        ${attachmentsList.map((a) => `<li style="margin-bottom:2px;">${escapeDocHtml(a)}</li>`).join('')}
      </ol>`
    : '';

  return `
    <div class="center bold" style="font-size:12.5pt;letter-spacing:0.03em;">${escapeDocHtml(settings.ministryHeaderTop)}</div>
    <div class="center bold" style="font-size:11pt;">${escapeDocHtml(settings.regionOfficeName.toUpperCase())}</div>
    <div class="center bold" style="font-size:11pt;">${escapeDocHtml(settings.cityOfficeName.toUpperCase())}</div>
    <div class="center" style="font-size:9.5pt;">${escapeDocHtml(settings.officeAddress)}</div>
    <div style="border-top:2px solid #0e7490;border-bottom:2px solid #15803d;height:4px;margin:10px 0 14px;"></div>

    <table style="margin-bottom:16px;font-size:11.5pt;">
      <tr>
        <td>15/ ${escapeDocHtml(params.refNumber || '_______________')}</td>
        <td class="right">${escapeDocHtml(formatUzbekDateQuoted(params.docDate))}</td>
      </tr>
    </table>

    <div style="margin-left:48%;margin-bottom:20px;font-weight:bold;font-size:12pt;">
      <div>${escapeDocHtml(params.recipientTitle)}</div>
      <div style="margin-top:8px;text-align:right;">${escapeDocHtml(params.recipientHead)}</div>
    </div>

    <div class="center bold" style="font-size:12.5pt;letter-spacing:0.04em;margin:12px 0 14px;">
      Yangi sotib olingan ov qurolini davlat ro‘yxatidan o‘tkazish haqida<br/>YO‘LLANMA XAT
    </div>

    <p class="indent">
      ${escapeDocHtml(settings.cityOfficeName)} tomonidan ${escapeDocHtml(hunter.region)}, ${escapeDocHtml(hunter.district)}, ${escapeDocHtml(hunter.address)}da
      yashovchi fuqaro <strong>${escapeDocHtml(hunter.fullName)}</strong>
      (JSHSHIR: ${escapeDocHtml(hunter.pinfl)}, pasport: ${escapeDocHtml(hunter.passportSeriesNumber)}, tel: ${escapeDocHtml(hunter.phone)})
      tomonidan ${escapeDocHtml(params.shopOrOrigin || 'ovchilik do‘konidan')}${params.invoiceInfo ? ` (${escapeDocHtml(params.invoiceInfo)})` : ''}
      qonuniy tartibda yangi sotib olingan quyidagi o‘qotar ov qurolini davlat hisobiga qo‘yish hamda belgilangan tartibda ro‘yxatdan o‘tkazish uchun
      to‘plangan hujjatlar yig‘majildi Sizga yuborilmoqda.
    </p>

    <table style="font-size:9.8pt;margin:12px 0;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th style="border:1px solid #222;padding:5px 4px;">T/r</th>
          <th style="border:1px solid #222;padding:5px 4px;">Turi</th>
          <th style="border:1px solid #222;padding:5px 4px;">Rusumi / modeli</th>
          <th style="border:1px solid #222;padding:5px 4px;">Kalibri</th>
          <th style="border:1px solid #222;padding:5px 4px;">Stvol</th>
          <th style="border:1px solid #222;padding:5px 4px;">Yili</th>
          <th style="border:1px solid #222;padding:5px 4px;">Zavod raqami</th>
          <th style="border:1px solid #222;padding:5px 4px;">Davlati</th>
        </tr>
      </thead>
      <tbody>${weaponRow}</tbody>
    </table>

    <p class="indent" style="font-size:11.5pt;">
      ${params.purchasePermitInfo ? `Sotib olish ruxsatnomasi: <strong>${escapeDocHtml(params.purchasePermitInfo)}</strong>. ` : ''}
      Ovchilik guvohnomasi: <strong>${escapeDocHtml(hunter.hunterCardNumber || '—')}</strong>${hunter.hunterCardIssuedDate ? ` (${escapeDocHtml(hunter.hunterCardIssuedDate)})` : ''}.
      Tibbiy ma’lumotnoma (086/u): <strong>${escapeDocHtml(hunter.medicalCertNumber || '—')}</strong> (muddati: ${escapeDocHtml(hunter.medicalCertExpiry || '—')}).
      Yashash manzilidagi seyf tekshiruvi: <strong>${escapeDocHtml(hunter.safeInspectionStatus)}</strong> (${escapeDocHtml(hunter.safeInspectionDate || '—')}).
    </p>

    ${
      params.feeSummaryLine
        ? `<div style="margin:10px 0;padding:7px 10px;border:1px solid #64748b;font-size:10.5pt;background:#f8fafc;">
             <strong>Davlat yig‘imi (BHM asosida):</strong> ${escapeDocHtml(params.feeSummaryLine)}
           </div>`
        : ''
    }

    ${
      params.extraNotes?.trim()
        ? `<p class="indent" style="font-size:11pt;"><strong>Qo‘shimcha ma’lumot:</strong> ${escapeDocHtml(params.extraNotes.trim())}</p>`
        : ''
    }

    <p class="indent">
      Ushbu fuqaro bo‘yicha IIOlarida qoralovchi materiallar mavjud emas, ma’muriy va jinoiy javobgarlikka tortilmagan,
      qurolni saqlash uchun talabga javob beradigan sharoitlar yaratilgan. Qurolni belgilangan tartibda viloyat ro‘yxatidan o‘tkazib,
      ROX ruxsatnomasini rasmiylashtirishda amaliy yordam berishingizni so‘rayman.
    </p>

    ${
      attachmentsHtml
        ? `<div style="margin-top:12px;">
             <div class="bold" style="font-size:11.5pt;">Ilova qilinayotgan hujjatlar:</div>
             ${attachmentsHtml}
           </div>`
        : ''
    }

    <table style="margin-top:28px;font-weight:bold;font-size:12pt;">
      <tr>
        <td style="width:55%;">${escapeDocHtml(settings.cityOfficeName)} boshlig‘i<br/>${escapeDocHtml(settings.chiefRank)}</td>
        <td class="right" style="vertical-align:bottom;">${escapeDocHtml(settings.chiefName)}</td>
      </tr>
    </table>

    <div style="margin-top:26px;font-size:10pt;font-weight:bold;">
      <div>Ijrochi: ${escapeDocHtml(params.executorLine)}</div>
    </div>
  `;
}

export function buildRegionRegistrationLetterHtml(params: RegionRegistrationLetterParams): string {
  return wrapDoc(
    `Viloyatga ro'yxatga olish xati - ${params.hunter.fullName}`,
    '',
    renderRegionRegistrationLetterBody(params)
  );
}

function extractBodyContent(fullDocHtml: string): string {
  const match = fullDocHtml.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  return match ? match[1] : fullDocHtml;
}

export function buildNewWeaponPackageHtml(params: {
  settings: RegistrySettings;
  hunter: HunterRecord;
  weapon: WeaponRecord;
  docDate: string;
  refNumber: string;
  shopOrOrigin: string;
  invoiceInfo: string;
  purchasePermitInfo: string;
  issuerCode: string;
  feeAmount: number;
  feeSummaryLine: string;
  attachments: string[];
  executorLine: string;
  extraNotes?: string;
}): string {
  const { settings, hunter, weapon } = params;
  const weaponDesc = `${weapon.model}, ${weapon.caliber}, ${weapon.barrelCount || '1-stvolli'}, raqami: ${weapon.serialNumber}`;

  const appDoc = buildExtendedApplicationHtml({
    recipientTitle: `${settings.cityOfficeName} boshlig‘i ${settings.chiefRank}`,
    recipientHead: settings.chiefName,
    hunter,
    birthYear: hunter.birthDate?.slice(0, 4) || '',
    applicationDate: params.docDate,
    title: 'Yangi qurolni ro‘yxatga olish arizasi',
    bodyText: `Ushbu ariza orqali Sizga shuni yozib ma’lum qilamanki, ${params.shopOrOrigin || 'ovchilik do‘konidan'}${params.invoiceInfo ? ` (${params.invoiceInfo})` : ''} ${weaponDesc} bo‘lgan o‘qotar ov qurolini sotib olib kelganligim sababli, meni nomimga davlat ro‘yxatidan o‘tkazib, ROX ruxsatnomasini rasmiylashtirib berishingizni so‘rayman.`,
    feeSummaryLine: params.feeSummaryLine,
    attachments: params.attachments,
    includeDocsChecklist: true,
    includeWarningFooter: false,
    settings,
  });

  const letterBody = renderRegionRegistrationLetterBody({
    settings,
    hunter,
    weapon,
    recipientTitle: settings.regionLicensingTitle,
    recipientHead: settings.regionLicensingHead,
    refNumber: params.refNumber,
    docDate: params.docDate,
    shopOrOrigin: params.shopOrOrigin,
    invoiceInfo: params.invoiceInfo,
    purchasePermitInfo: params.purchasePermitInfo,
    feeSummaryLine: params.feeSummaryLine,
    attachments: params.attachments,
    executorLine: params.executorLine,
    extraNotes: params.extraNotes,
  });

  const cardDoc = buildQurolCardHtml({
    settings,
    hunter,
    weapon,
    issuerCode: params.issuerCode || 'A-1',
  });

  const dalDoc = buildDalolatnomaHtml({
    settings,
    hunter,
    weapon,
    docDate: params.docDate,
    inspectorLine: settings.inspectorRankTitle,
    participants: '',
    windowBars: 'Mavjud / talabga javob beradi',
    doorStrength: 'Temir eshik, mustahkam',
    wallFloorStrength: 'Mustahkam',
    alarmConnected: 'Ulanmagan / talab etilmaydi',
    safeStorage: 'Temir seyfda, qulflangan',
    docsStatus: 'Yangi sotib olingan qurol hujjatlari to‘liq taqdim etildi',
    defects: [],
    previousResult: 'Birinchi marta ro‘yxatga olinmoqda',
    decision: 'Qurolni saqlash sharoitlari talabga javob beradi',
  });

  const warnDoc = buildRasmiyOgohlantirishHtml({
    settings,
    hunter,
    docDate: params.docDate,
  });

  const feeDoc = buildFeeCalculationHtml({
    settings,
    hunterName: hunter.fullName,
    hunterPinfl: hunter.pinfl,
    bhmAmount: settings.bhmAmount || 440000,
    lines: [
      {
        code: '4',
        title: 'Fuqaroviy qurolni saqlash va olib yurishga doir ruxsatnoma (ROX)',
        percentOfBhm: 100,
        modeLabel: 'Yangi / ro‘yxatga olish (100%)',
        quantity: 1,
        amount: params.feeAmount,
      },
    ],
    totalAmount: params.feeAmount,
    date: params.docDate,
  });

  return wrapDoc(
    `Yangi qurol hujjatlar paketi - ${hunter.fullName}`,
    '',
    `
      ${extractBodyContent(appDoc)}
      <div class="page-break"></div>
      ${letterBody}
      <div class="page-break"></div>
      ${extractBodyContent(cardDoc)}
      <div class="page-break"></div>
      ${extractBodyContent(dalDoc)}
      <div class="page-break"></div>
      ${extractBodyContent(warnDoc)}
      <div class="page-break"></div>
      ${extractBodyContent(feeDoc)}
    `
  );
}

export interface GeneralReportHunterRow {
  index: number;
  fullName: string;
  pinfl: string;
  passport: string;
  phone: string;
  location: string;
  hunterCard: string;
  medicalExpiry: string;
  safeStatus: string;
  weaponsSummary: string;
  weaponsCount: number;
  nearestStatus: string;
}

export interface GeneralReportWeaponRow {
  index: number;
  ownerName: string;
  pinfl: string;
  phone: string;
  location: string;
  type: string;
  model: string;
  caliber: string;
  serialNumber: string;
  manufactureYear: string;
  permit: string;
  issuedDate: string;
  expiryDate: string;
  statusLabel: string;
}

export function buildGeneralReportHtml(params: {
  settings: RegistrySettings;
  reportDate: string;
  mode: 'hunters' | 'weapons';
  filterSummary: string;
  stats: {
    huntersCount: number;
    weaponsCount: number;
    expiredCount: number;
    upcomingCount: number;
    safeIssuesCount: number;
  };
  typeBreakdown: Array<{ label: string; count: number }>;
  hunterRows?: GeneralReportHunterRow[];
  weaponRows?: GeneralReportWeaponRow[];
}): string {
  const { settings } = params;
  const breakdownCells = params.typeBreakdown
    .map(
      (b) =>
        `<td style="border:1px solid #94a3b8;padding:4px 8px;text-align:center;"><strong>${escapeDocHtml(b.count)}</strong><br/><span style="font-size:8pt;color:#475569;">${escapeDocHtml(b.label)}</span></td>`
    )
    .join('');

  const tableHtml =
    params.mode === 'hunters'
      ? `<table style="font-size:8.5pt;margin-top:10px;">
          <thead>
            <tr style="background:#e2e8f0;">
              <th style="border:1px solid #334155;padding:5px 4px;">T/r</th>
              <th style="border:1px solid #334155;padding:5px 4px;text-align:left;">F.I.Sh</th>
              <th style="border:1px solid #334155;padding:5px 4px;">JSHSHIR / Pasport</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Telefon</th>
              <th style="border:1px solid #334155;padding:5px 4px;text-align:left;">Manzil / hudud</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Ovchilik guv.</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Tibbiy ko‘rik</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Seyf holati</th>
              <th style="border:1px solid #334155;padding:5px 4px;text-align:left;">Biriktirilgan qurollar</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Muddat holati</th>
            </tr>
          </thead>
          <tbody>
            ${(params.hunterRows || [])
              .map(
                (r) => `<tr>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${r.index}</td>
                  <td style="border:1px solid #64748b;padding:4px;"><strong>${escapeDocHtml(r.fullName)}</strong></td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.pinfl)}<br/>${escapeDocHtml(r.passport)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.phone)}</td>
                  <td style="border:1px solid #64748b;padding:4px;">${escapeDocHtml(r.location)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.hunterCard)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.medicalExpiry)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.safeStatus)}</td>
                  <td style="border:1px solid #64748b;padding:4px;">${escapeDocHtml(r.weaponsSummary || '—')} (${r.weaponsCount})</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.nearestStatus)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : `<table style="font-size:8.5pt;margin-top:10px;">
          <thead>
            <tr style="background:#e2e8f0;">
              <th style="border:1px solid #334155;padding:5px 4px;">T/r</th>
              <th style="border:1px solid #334155;padding:5px 4px;text-align:left;">Egasi (F.I.Sh)</th>
              <th style="border:1px solid #334155;padding:5px 4px;">JSHSHIR</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Telefon</th>
              <th style="border:1px solid #334155;padding:5px 4px;text-align:left;">Hudud</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Qurol turi</th>
              <th style="border:1px solid #334155;padding:5px 4px;text-align:left;">Rusumi</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Kalibr</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Zavod № / Yili</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Ruxsatnoma</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Berilgan — Tugaydi</th>
              <th style="border:1px solid #334155;padding:5px 4px;">Holat</th>
            </tr>
          </thead>
          <tbody>
            ${(params.weaponRows || [])
              .map(
                (r) => `<tr>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${r.index}</td>
                  <td style="border:1px solid #64748b;padding:4px;"><strong>${escapeDocHtml(r.ownerName)}</strong></td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.pinfl)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.phone)}</td>
                  <td style="border:1px solid #64748b;padding:4px;">${escapeDocHtml(r.location)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.type)}</td>
                  <td style="border:1px solid #64748b;padding:4px;"><strong>${escapeDocHtml(r.model)}</strong></td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.caliber)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.serialNumber)} (${escapeDocHtml(r.manufactureYear || '—')})</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.permit)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.issuedDate)}<br/>${escapeDocHtml(r.expiryDate)}</td>
                  <td style="border:1px solid #64748b;padding:4px;text-align:center;">${escapeDocHtml(r.statusLabel)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`;

  return `<!doctype html>
<html lang="uz">
<head>
<meta charset="UTF-8" />
<title>Umumiy hisobot - ${escapeDocHtml(params.reportDate)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: "Times New Roman", Georgia, serif; font-size: 10pt; color: #000; margin: 0; padding: 14px; }
  table { border-collapse: collapse; width: 100%; }
  .center { text-align: center; }
  .right { text-align: right; }
  .bold { font-weight: bold; }
</style>
</head>
<body>
  <div class="center bold" style="font-size:11.5pt;">${escapeDocHtml(settings.ministryHeaderTop)}</div>
  <div class="center bold" style="font-size:10.5pt;">${escapeDocHtml(settings.regionOfficeName.toUpperCase())} — ${escapeDocHtml(settings.cityOfficeName.toUpperCase())}</div>
  <div class="center bold" style="font-size:12.5pt;margin:8px 0 4px;">
    OVCHILAR VA QUROLLAR BO‘YICHA UMUMIY HISOBOT (${params.mode === 'hunters' ? 'OVCHILAR KESIMIDA' : 'QUROLLAR KESIMIDA'})
  </div>
  <div class="center" style="font-size:9pt;color:#334155;margin-bottom:10px;">
    Sana: <strong>${escapeDocHtml(formatUzbekDateQuoted(params.reportDate))}</strong> &nbsp;|&nbsp; Filtr: ${escapeDocHtml(params.filterSummary)}
  </div>

  <table style="margin-bottom:8px;font-size:9pt;">
    <tr>
      <td style="border:1px solid #94a3b8;padding:4px 8px;text-align:center;background:#f8fafc;"><strong>${params.stats.huntersCount}</strong><br/><span style="font-size:8pt;">Jami ovchilar</span></td>
      <td style="border:1px solid #94a3b8;padding:4px 8px;text-align:center;background:#f8fafc;"><strong>${params.stats.weaponsCount}</strong><br/><span style="font-size:8pt;">Jami qurollar</span></td>
      <td style="border:1px solid #94a3b8;padding:4px 8px;text-align:center;background:#fef2f2;"><strong>${params.stats.expiredCount}</strong><br/><span style="font-size:8pt;">Muddati o‘tgan</span></td>
      <td style="border:1px solid #94a3b8;padding:4px 8px;text-align:center;background:#fffbeb;"><strong>${params.stats.upcomingCount}</strong><br/><span style="font-size:8pt;">Muddati yaqin</span></td>
      <td style="border:1px solid #94a3b8;padding:4px 8px;text-align:center;background:#f8fafc;"><strong>${params.stats.safeIssuesCount}</strong><br/><span style="font-size:8pt;">Seyf nazorati</span></td>
      ${breakdownCells}
    </tr>
  </table>

  ${tableHtml}

  <table style="margin-top:24px;font-weight:bold;font-size:10.5pt;">
    <tr>
      <td style="width:55%;">${escapeDocHtml(settings.cityOfficeName)} boshlig‘i (${escapeDocHtml(settings.chiefRank)}): _____________ ${escapeDocHtml(settings.chiefName)}</td>
      <td class="right">Ijrochi: ${escapeDocHtml(settings.inspectorRankTitle)}</td>
    </tr>
  </table>
</body>
</html>`;
}

