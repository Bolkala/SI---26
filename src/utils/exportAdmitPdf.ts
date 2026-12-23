import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { PipelineItem } from '../context/PipelineContext';

function cleanVal(val?: string | null): string {
  const s = (val ?? '').trim();
  if (!s || s === '—' || s === '-' || s === 'N/A' || s === 'n/a') return '';
  return s.replace(/₹\s*/g, 'Rs. ').replace(/[–—]/g, '-');
}

function formatDisplayDate(iso?: string): string {
  const cleaned = cleanVal(iso);
  if (!cleaned) return '';
  const d = new Date(cleaned);
  if (Number.isNaN(d.getTime())) return cleaned;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDob(dob?: string): string {
  const cleaned = cleanVal(dob);
  if (!cleaned) return '';
  const parts = cleaned.split('-');
  if (parts.length !== 3) return cleaned;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return cleaned;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const DOC_META: { key: 'aadhar' | 'marksheet' | 'pan' | 'schoolCert'; label: string }[] = [
  { key: 'aadhar', label: 'Aadhar Card' },
  { key: 'marksheet', label: 'Marksheet' },
  { key: 'pan', label: 'PAN Card' },
  { key: 'schoolCert', label: 'School Certificate' },
];

interface LoadedImage {
  dataUrl: string;
  format: 'JPEG' | 'PNG';
  width: number;
  height: number;
}

function loadImageForPdf(src: string): Promise<LoadedImage | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const w = img.naturalWidth || 1;
        const h = img.naturalHeight || 1;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const isPng = src.startsWith('data:image/png');
        resolve({
          dataUrl: canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92),
          format: isPng ? 'PNG' : 'JPEG',
          width: w,
          height: h,
        });
      } catch {
        if (src.startsWith('data:image/')) {
          resolve({
            dataUrl: src,
            format: src.startsWith('data:image/png') ? 'PNG' : 'JPEG',
            width: img.naturalWidth || 1,
            height: img.naturalHeight || 1,
          });
        } else {
          resolve(null);
        }
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawContainedImage(
  pdf: jsPDF,
  loaded: LoadedImage,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
): void {
  const imgRatio = loaded.width / loaded.height;
  const boxRatio = boxW / boxH;
  let drawW = boxW;
  let drawH = boxH;
  if (imgRatio > boxRatio) {
    drawH = boxW / imgRatio;
  } else {
    drawW = boxH * imgRatio;
  }
  const x = boxX + (boxW - drawW) / 2;
  const y = boxY + (boxH - drawH) / 2;
  pdf.addImage(loaded.dataUrl, loaded.format, x, y, drawW, drawH, undefined, 'FAST');
}

type FieldDef = { label: string; value: string; mono?: boolean; colSpan?: 1 | 2 | 3 };

function measureFieldGrid(
  pdf: jsPDF,
  fields: FieldDef[],
  totalW: number,
  cols: number,
  colGap: number,
  labelFontSize: number,
  valFontSize: number,
  lineHeight: number,
  rowGap: number,
): number {
  const colW = (totalW - colGap * (cols - 1)) / cols;
  let height = 0;
  let col = 0;
  let rowMax = 0;

  for (const field of fields) {
    const span = Math.min(field.colSpan ?? 1, cols);
    if (col > 0 && col + span > cols) {
      height += rowMax;
      col = 0;
      rowMax = 0;
    }
    const w = colW * span + colGap * (span - 1);
    pdf.setFont(field.mono ? 'courier' : 'helvetica', 'bold');
    pdf.setFontSize(valFontSize);
    const wrapped = pdf.splitTextToSize(field.value, w) as string[];
    const usedH = labelFontSize * 0.45 + 1.4 + wrapped.length * lineHeight + rowGap;

    rowMax = Math.max(rowMax, usedH);
    col += span;
    if (col >= cols) {
      height += rowMax;
      col = 0;
      rowMax = 0;
    }
  }
  if (col > 0) height += rowMax;
  return height;
}

function drawFieldGrid(
  pdf: jsPDF,
  fields: FieldDef[],
  startX: number,
  startY: number,
  totalW: number,
  cols: number,
  colGap: number,
  labelColor: [number, number, number],
  labelFontSize: number,
  valFontSize: number,
  lineHeight: number,
  rowGap: number,
): number {
  const colW = (totalW - colGap * (cols - 1)) / cols;
  let y = startY;
  let col = 0;
  let rowMax = 0;

  for (const field of fields) {
    const span = Math.min(field.colSpan ?? 1, cols);
    if (col > 0 && col + span > cols) {
      y += rowMax;
      col = 0;
      rowMax = 0;
    }
    const x = startX + col * (colW + colGap);
    const w = colW * span + colGap * (span - 1);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(labelFontSize);
    pdf.setTextColor(labelColor[0], labelColor[1], labelColor[2]);
    pdf.text(field.label.toUpperCase(), x, y);

    pdf.setFont(field.mono ? 'courier' : 'helvetica', 'bold');
    pdf.setFontSize(valFontSize);
    pdf.setTextColor(15, 41, 74);
    const wrapped = pdf.splitTextToSize(field.value, w) as string[];
    const valueOffset = labelFontSize * 0.45 + 1.4;
    pdf.text(wrapped, x, y + valueOffset);
    const usedH = valueOffset + wrapped.length * lineHeight + rowGap;

    rowMax = Math.max(rowMax, usedH);
    col += span;
    if (col >= cols) {
      y += rowMax;
      col = 0;
      rowMax = 0;
    }
  }
  if (col > 0) y += rowMax;
  return y;
}

async function buildSurveyReportPdfDoc(
  item: PipelineItem,
  institutionTitleOverride?: string,
  institutionDetailsOverride?: string,
): Promise<{ pdf: jsPDF; fileBase: string } | null> {
  const form = item.formData;
  if (!form) return null;

  const docPages: { title: string; urls: string[] }[] = [];
  for (const meta of DOC_META) {
    const list = (item.documents[meta.key] ?? []).filter(Boolean);
    if (list.length > 0) {
      docPages.push({ title: meta.label, urls: list.slice(0, 2) });
    }
  }

  const serialNo = cleanVal(item.serialNo);
  const fullName = cleanVal(form.fullName);
  const guardianName = cleanVal(form.guardianName);
  const schoolName = cleanVal(form.schoolName);
  const dobText = formatDob(form.dob);
  const ageVal = cleanVal(form.age);
  const genderVal = cleanVal(form.gender);
  const categoryVal = cleanVal(form.category);
  const phone = cleanVal(form.phone);
  const email = cleanVal(form.email);
  const cityState = [cleanVal(form.city), cleanVal(form.state)].filter(Boolean).join(', ');
  const issueDate = formatDisplayDate(item.submittedAt);
  const address = cleanVal(form.address);
  const examCenter = cleanVal(form.examCenter);

  const bloodGroup = cleanVal(form.bloodGroup);
  const currentClass = cleanVal(form.currentClass);
  const preferredLanguage = cleanVal(form.preferredLanguage);
  const guardianPhone = cleanVal(form.guardianPhone);
  const annualIncome = cleanVal(form.annualIncome);
  const hasInternet = cleanVal(form.hasInternet);
  const deviceAvailable = cleanVal(form.deviceAvailable);
  const transportMode = cleanVal(form.transportMode);
  const scholarshipStatus = cleanVal(form.scholarshipStatus);
  const healthIssue = cleanVal(form.healthIssue);
  const careerGoal = cleanVal(form.careerGoal);
  const surveyRemarks = cleanVal(form.surveyRemarks);

  const institutionTitle = cleanVal(institutionTitleOverride) || schoolName;
  const headerAddressLine = cleanVal(institutionDetailsOverride);
  const headerContactParts = [phone, email].filter(Boolean).join('  ·  ');

  const qrLines = [
    serialNo ? `Serial: ${serialNo}` : '',
    fullName ? `Name: ${fullName}` : '',
    guardianName ? `Guardian: ${guardianName}` : '',
    schoolName ? `School: ${schoolName}` : '',
    dobText ? `DOB: ${dobText}` : '',
    ageVal ? `Age: ${ageVal}` : '',
    genderVal ? `Gender: ${genderVal}` : '',
    categoryVal ? `Category: ${categoryVal}` : '',
    phone ? `Phone: ${phone}` : '',
    email ? `Email: ${email}` : '',
    address ? `Address: ${address}` : '',
    cityState ? `Location: ${cityState}` : '',
    examCenter ? `Exam Centre: ${examCenter}` : '',
    currentClass ? `Class: ${currentClass}` : '',
    bloodGroup ? `Blood Group: ${bloodGroup}` : '',
    preferredLanguage ? `Language: ${preferredLanguage}` : '',
    guardianPhone ? `Guardian Phone: ${guardianPhone}` : '',
    annualIncome ? `Income: ${annualIncome}` : '',
    hasInternet ? `Internet: ${hasInternet}` : '',
    deviceAvailable ? `Device: ${deviceAvailable}` : '',
    transportMode ? `Transport: ${transportMode}` : '',
    scholarshipStatus ? `Scholarship: ${scholarshipStatus}` : '',
    healthIssue ? `Health: ${healthIssue}` : '',
    careerGoal ? `Career Goal: ${careerGoal}` : '',
    surveyRemarks ? `Remarks: ${surveyRemarks}` : '',
    issueDate ? `Date: ${issueDate}` : '',
  ].filter(Boolean);

  const qrDataUrl = await QRCode.toDataURL(qrLines.join('\n') || 'SI-26', {
    width: 420,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f294a', light: '#ffffff' },
  });

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const pad = 16;
  const innerX = pad;
  const innerY = pad;
  const innerW = pageW - pad * 2; // 178
  const innerH = pageH - pad * 2; // 265

  // Top Navy Banner with generous QR Code positioned at the right end
  const qrSize = 30;
  const headerPadX = 7;
  const headerGap = 6;
  const textColX = innerX + headerPadX;
  const textColW = innerW - headerPadX * 2 - qrSize - headerGap;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13.5);
  const titleLines = institutionTitle
    ? (pdf.splitTextToSize(institutionTitle.toUpperCase(), textColW) as string[])
    : [];
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const addrLines = headerAddressLine
    ? (pdf.splitTextToSize(headerAddressLine, textColW) as string[])
    : [];
  const textBlockH =
    titleLines.length * 5.6 +
    (addrLines.length > 0 ? 1.5 + addrLines.length * 4.0 : 0) +
    (headerContactParts ? 5.5 : 0);
  const headerH = Math.max(qrSize + 8, textBlockH + 11);

  // Banner background + right accent + bottom gold bar
  pdf.setFillColor(15, 41, 74);
  pdf.roundedRect(innerX, innerY, innerW, headerH, 3.5, 3.5, 'F');
  pdf.setFillColor(30, 80, 145);
  pdf.roundedRect(innerX + innerW * 0.52, innerY, innerW * 0.48, headerH, 3.5, 3.5, 'F');
  pdf.rect(innerX + innerW * 0.52, innerY, 8, headerH, 'F');
  pdf.setFillColor(245, 197, 66);
  pdf.rect(innerX + 1.2, innerY + headerH - 2, innerW - 2.4, 2, 'F');

  // Vertically center left institution text block inside banner
  let textY = innerY + (headerH - 2 - textBlockH) / 2 + 4.4;
  if (titleLines.length > 0) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text(titleLines, textColX, textY);
    textY += titleLines.length * 5.6;
  }
  if (addrLines.length > 0) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(224, 242, 254);
    pdf.text(addrLines, textColX, textY + 0.8);
    textY += 1.5 + addrLines.length * 4.0;
  }
  if (headerContactParts) {
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(253, 230, 138);
    pdf.text(headerContactParts, textColX, textY + 1.4, {
      maxWidth: textColW,
    });
  }

  // Generous QR Code at the right end of the top banner
  const qrBoxX = innerX + innerW - headerPadX - qrSize;
  const qrBoxY = innerY + (headerH - 2 - qrSize) / 2;
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(qrBoxX, qrBoxY, qrSize, qrSize, 2.2, 2.2, 'F');
  if (qrDataUrl) {
    pdf.addImage(qrDataUrl, 'PNG', qrBoxX + 1.6, qrBoxY + 1.6, qrSize - 3.2, qrSize - 3.2);
  }

  // UPPER BODY: Photo in original ratio (Col 1) + Name, Serial & Primary Details (Cols 2–3)
  const colGap = 7;
  const leftColW = (innerW - colGap * 2) / 3;
  const rightColX = innerX + leftColW + colGap;
  const rightColW = innerW - leftColW - colGap;
  const bodyY = innerY + headerH + 7;

  pdf.setFillColor(248, 250, 252);
  pdf.roundedRect(innerX, bodyY, leftColW, leftColW, 2.5, 2.5, 'F');
  if (cleanVal(item.cameraPhotoUrl)) {
    const photo = await loadImageForPdf(item.cameraPhotoUrl);
    if (photo) {
      drawContainedImage(pdf, photo, innerX + 1.5, bodyY + 1.5, leftColW - 3, leftColW - 3);
    }
  }
  const photoBottomY = bodyY + leftColW;

  const rawInfoFields: FieldDef[] = [
    { label: 'Guardian', value: guardianName },
    { label: 'Issue Date', value: issueDate },
    { label: 'DOB', value: dobText },
    {
      label: 'Age / Gender',
      value: [ageVal ? `${ageVal} yrs` : '', genderVal].filter(Boolean).join(' · '),
    },
    { label: 'Category', value: categoryVal },
    { label: 'Phone', value: phone, mono: true },
  ];
  const infoFields = rawInfoFields.filter((f) => Boolean(f.value));

  const rawTopBelowFields: FieldDef[] = [
    { label: 'Email', value: email },
    { label: 'School', value: schoolName },
  ];
  const topBelowFields = rawTopBelowFields.filter((f) => Boolean(f.value));

  const rawExtraFields: FieldDef[] = [
    { label: 'Address', value: address, colSpan: 2 },
    { label: 'Location', value: cityState },
    { label: 'Exam Centre', value: examCenter, colSpan: 2 },
    { label: 'Class', value: currentClass },
    { label: 'Blood Group', value: bloodGroup },
    { label: 'Language', value: preferredLanguage },
    { label: 'Guardian Ph.', value: guardianPhone, mono: true },
    { label: 'Income', value: annualIncome },
    { label: 'Internet', value: hasInternet },
    { label: 'Device', value: deviceAvailable },
    { label: 'Career Goal', value: careerGoal },
    { label: 'Scholarship', value: scholarshipStatus },
    { label: 'Health Note', value: healthIssue },
  ];
  const extraFields = rawExtraFields.filter((f) => Boolean(f.value));

  const maxBottomY = innerY + innerH;
  const presets = [
    { labelFs: 6.8, valFs: 9.0, lh: 3.9, rg: 3.2, sectionGap: 6.5 },
    { labelFs: 6.3, valFs: 8.2, lh: 3.5, rg: 2.6, sectionGap: 5.5 },
    { labelFs: 5.8, valFs: 7.5, lh: 3.1, rg: 2.0, sectionGap: 4.5 },
    { labelFs: 5.3, valFs: 6.8, lh: 2.8, rg: 1.6, sectionGap: 4.0 },
  ];

  // Re-measure upper right block cleanly to vertically center alongside the photo
  const nameBlockH = (() => {
    if (!fullName && !serialNo) return 0;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13.5);
    const nl = fullName ? (pdf.splitTextToSize(fullName, rightColW - 6) as string[]) : [];
    return (nl.length > 0 ? nl.length * 5.2 : 0) + (serialNo ? 4.8 : 0) + 4.5;
  })();

  let chosen = presets[presets.length - 1];
  for (const preset of presets) {
    const primaryH = measureFieldGrid(pdf, infoFields, rightColW, 2, 5.5, preset.labelFs, preset.valFs, preset.lh, preset.rg);
    const upperRowH = Math.max(leftColW, nameBlockH + primaryH);
    const topBelowH =
      topBelowFields.length > 0
        ? measureFieldGrid(
            pdf,
            topBelowFields,
            innerW,
            topBelowFields.length === 2 ? 2 : 1,
            6,
            preset.labelFs,
            preset.valFs,
            preset.lh,
            preset.rg,
          ) + 2
        : 0;
    const extraH =
      extraFields.length > 0
        ? measureFieldGrid(pdf, extraFields, innerW, 3, 5.5, preset.labelFs, preset.valFs, preset.lh, preset.rg)
        : 0;
    chosen = preset;
    if (bodyY + upperRowH + preset.sectionGap + topBelowH + extraH <= maxBottomY) break;
  }

  // Draw Name, Serial & core info vertically centered at the Photo level
  const primaryGridH = measureFieldGrid(pdf, infoFields, rightColW, 2, 5.5, chosen.labelFs, chosen.valFs, chosen.lh, chosen.rg);
  const totalRightBlockH = nameBlockH + primaryGridH;
  const centeredStartY = bodyY + Math.max(0, (leftColW - totalRightBlockH) / 2);

  let rightY = centeredStartY;
  if (fullName || serialNo) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13.5);
    const nameLines = fullName ? (pdf.splitTextToSize(fullName, rightColW - 6) as string[]) : [];
    const blockH = (nameLines.length > 0 ? nameLines.length * 5.2 : 0) + (serialNo ? 4.8 : 0);

    pdf.setFillColor(37, 99, 235);
    pdf.roundedRect(rightColX, rightY - 2.5, 1.5, blockH + 0.8, 0.75, 0.75, 'F');

    let nameY = rightY + 1.6;
    if (nameLines.length > 0) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13.5);
      pdf.setTextColor(15, 41, 74);
      pdf.text(nameLines, rightColX + 4, nameY);
      nameY += nameLines.length * 5.2;
    }
    if (serialNo) {
      pdf.setFont('courier', 'bold');
      pdf.setFontSize(8.8);
      pdf.setTextColor(67, 56, 202);
      pdf.text(`#${serialNo}`, rightColX + 4, nameY - 0.3);
    }
    rightY += blockH + 4.5;
  }

  const afterPrimaryY = drawFieldGrid(
    pdf,
    infoFields,
    rightColX,
    rightY,
    rightColW,
    2,
    5.5,
    [29, 78, 216],
    chosen.labelFs,
    chosen.valFs,
    chosen.lh,
    chosen.rg,
  );

  // Horizontal divider directly below the Photo level, followed by Email, School & all remaining details
  if (topBelowFields.length > 0 || extraFields.length > 0) {
    const dividerY = Math.max(photoBottomY, afterPrimaryY) + chosen.sectionGap * 0.55;
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.35);
    pdf.line(innerX, dividerY, innerX + innerW, dividerY);

    let lowerY = dividerY + chosen.sectionGap * 0.95;

    if (topBelowFields.length > 0) {
      lowerY =
        drawFieldGrid(
          pdf,
          topBelowFields,
          innerX,
          lowerY,
          innerW,
          topBelowFields.length === 2 ? 2 : 1,
          6,
          [29, 78, 216],
          chosen.labelFs,
          chosen.valFs,
          chosen.lh,
          chosen.rg,
        ) + 2.5;
    }

    if (extraFields.length > 0) {
      drawFieldGrid(
        pdf,
        extraFields,
        innerX,
        lowerY,
        innerW,
        3,
        5.5,
        [79, 70, 229],
        chosen.labelFs,
        chosen.valFs,
        chosen.lh,
        chosen.rg,
      );
    }
  }

  // PAGES 2..5: Blank White A4 Sheet per Document, Thick Padding, Bold Title in Top Padding
  for (const page of docPages) {
    pdf.addPage('a4', 'portrait');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.setTextColor(15, 41, 74);
    pdf.text(page.title.toUpperCase(), pageW / 2, 16, { align: 'center' });

    // Short colorful accent underline under title
    pdf.setFillColor(15, 41, 74);
    pdf.roundedRect(pageW / 2 - 14, 18.5, 14, 1.2, 0.6, 0.6, 'F');
    pdf.setFillColor(245, 197, 66);
    pdf.roundedRect(pageW / 2, 18.5, 14, 1.2, 0.6, 0.6, 'F');

    const docX = 20;
    const docY = 28;
    const docW = pageW - 40;
    const docH = pageH - docY - 20;

    const loadedList: LoadedImage[] = [];
    for (const url of page.urls) {
      const img = await loadImageForPdf(url);
      if (img) loadedList.push(img);
    }

    if (loadedList.length === 1) {
      drawContainedImage(pdf, loadedList[0], docX, docY, docW, docH);
    } else if (loadedList.length >= 2) {
      const avgHOverW =
        loadedList.reduce((acc, img) => acc + img.height / img.width, 0) / loadedList.length;
      const splitGap = 7;
      if (avgHOverW > 1.0) {
        const halfBoxW = (docW - splitGap) / 2;
        drawContainedImage(pdf, loadedList[0], docX, docY, halfBoxW, docH);
        drawContainedImage(pdf, loadedList[1], docX + halfBoxW + splitGap, docY, halfBoxW, docH);
      } else {
        const halfBoxH = (docH - splitGap) / 2;
        drawContainedImage(pdf, loadedList[0], docX, docY, docW, halfBoxH);
        drawContainedImage(pdf, loadedList[1], docX, docY + halfBoxH + splitGap, docW, halfBoxH);
      }
    }
  }

  const fileBase = (fullName || `survey-report-${serialNo || 'si26'}`)
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return { pdf, fileBase: fileBase || 'survey_report' };
}

export async function downloadAdmitCardPdf(
  item: PipelineItem,
  institutionTitleOverride?: string,
  institutionDetailsOverride?: string,
): Promise<void> {
  const built = await buildSurveyReportPdfDoc(
    item,
    institutionTitleOverride,
    institutionDetailsOverride,
  );
  if (!built) return;
  built.pdf.save(`${built.fileBase}.pdf`);
}

export async function generateSurveyReportPdfBase64(
  item: PipelineItem,
  institutionTitleOverride?: string,
  institutionDetailsOverride?: string,
): Promise<{ base64: string; fileName: string } | null> {
  const built = await buildSurveyReportPdfDoc(
    item,
    institutionTitleOverride,
    institutionDetailsOverride,
  );
  if (!built) return null;
  const dataUri = built.pdf.output('datauristring');
  const commaIdx = dataUri.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : '';
  if (!base64) return null;
  return { base64, fileName: `${built.fileBase}.pdf` };
}
