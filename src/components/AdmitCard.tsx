import { FileDown, Loader2, Printer, Send, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { useBackendData } from '../context/DataContext';
import type { PipelineItem } from '../context/PipelineContext';
import { downloadAdmitCardPdf } from '../utils/exportAdmitPdf';

function cleanVal(val?: string | null): string {
  const s = (val ?? '').trim();
  if (!s || s === '—' || s === '-' || s === 'N/A' || s === 'n/a') {
    return '';
  }
  return s;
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

interface FieldEntry {
  label: string;
  value: string;
  mono?: boolean;
  colSpan?: 1 | 2 | 3;
}

export function AdmitCard({
  item,
  onClose,
  onPublish,
  publishBusy = false,
}: {
  item: PipelineItem;
  onClose?: () => void;
  onPublish?: () => void;
  publishBusy?: boolean;
}) {
  const { institutionEntries } = useBackendData();
  const form = item.formData;
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);

  const docPages = useMemo(() => {
    const pages: { title: string; urls: string[] }[] = [];
    for (const meta of DOC_META) {
      const list = (item.documents[meta.key] ?? []).filter(Boolean);
      if (list.length > 0) {
        pages.push({ title: meta.label, urls: list.slice(0, 2) });
      }
    }
    return pages;
  }, [item.documents]);

  const serialNo = cleanVal(item.serialNo);
  const fullName = cleanVal(form?.fullName);
  const guardianName = cleanVal(form?.guardianName);
  const schoolName = cleanVal(form?.schoolName);
  const dobText = formatDob(form?.dob);
  const ageVal = cleanVal(form?.age);
  const genderVal = cleanVal(form?.gender);
  const categoryVal = cleanVal(form?.category);
  const phone = cleanVal(form?.phone);
  const email = cleanVal(form?.email);
  const cityState = [cleanVal(form?.city), cleanVal(form?.state)].filter(Boolean).join(', ');
  const issueDate = formatDisplayDate(item.submittedAt);
  const address = cleanVal(form?.address);
  const examCenter = cleanVal(form?.examCenter);
  const hasPhoto = Boolean(cleanVal(item.cameraPhotoUrl));

  // Survey fields
  const bloodGroup = cleanVal(form?.bloodGroup);
  const currentClass = cleanVal(form?.currentClass);
  const preferredLanguage = cleanVal(form?.preferredLanguage);
  const guardianPhone = cleanVal(form?.guardianPhone);
  const annualIncome = cleanVal(form?.annualIncome);
  const hasInternet = cleanVal(form?.hasInternet);
  const deviceAvailable = cleanVal(form?.deviceAvailable);
  const transportMode = cleanVal(form?.transportMode);
  const scholarshipStatus = cleanVal(form?.scholarshipStatus);
  const healthIssue = cleanVal(form?.healthIssue);
  const careerGoal = cleanVal(form?.careerGoal);
  const surveyRemarks = cleanVal(form?.surveyRemarks);

  const latestInstitution = institutionEntries[0];
  const institutionTitle = cleanVal(latestInstitution?.title) || schoolName;
  const institutionDetails = cleanVal(latestInstitution?.details);

  const qrPayload = useMemo(() => {
    const lines = [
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
    return lines.join('\n') || 'SI-26';
  }, [
    address,
    ageVal,
    annualIncome,
    bloodGroup,
    careerGoal,
    categoryVal,
    cityState,
    currentClass,
    deviceAvailable,
    dobText,
    email,
    examCenter,
    fullName,
    genderVal,
    guardianName,
    guardianPhone,
    hasInternet,
    healthIssue,
    issueDate,
    phone,
    preferredLanguage,
    scholarshipStatus,
    schoolName,
    serialNo,
    surveyRemarks,
    transportMode,
  ]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 420,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f294a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  if (!form) {
    return null;
  }

  const rawInfoFields: FieldEntry[] = [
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

  const rawTopBelowFields: FieldEntry[] = [
    { label: 'Email', value: email },
    { label: 'School', value: schoolName },
  ];
  const topBelowFields = rawTopBelowFields.filter((f) => Boolean(f.value));

  const rawExtraFields: FieldEntry[] = [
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

  const headerContactParts = [phone, email].filter(Boolean).join('  ·  ');
  const headerAddressLine = institutionDetails;

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadAdmitCardPdf(item, institutionTitle, institutionDetails);
    } finally {
      setPdfBusy(false);
    }
  };

  const floatingActions = (
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed top-4 right-4 z-[70] flex items-center gap-2 bg-transparent print:hidden"
    >
      <button
        type="button"
        onClick={() => void handleDownloadPdf()}
        disabled={pdfBusy}
        aria-label="Download PDF"
        title="Download PDF"
        className="header-btn-3d inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-rose-600 text-white shadow-md transition-colors hover:bg-rose-500 disabled:opacity-60"
      >
        {pdfBusy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <FileDown className="h-4.5 w-4.5" />}
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        aria-label="Print"
        title="Print"
        className="header-btn-3d inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-slate-900 text-white shadow-md transition-colors hover:bg-slate-800 dark:bg-amber-500 dark:text-slate-950"
      >
        <Printer className="h-4.5 w-4.5" />
      </button>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          title="Close"
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 shadow-md transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-3 pt-12 print:pt-0">
      {/* True viewport-fixed floating top-right icons rendered outside modal scroll/backdrop-filter */}
      {typeof document !== 'undefined' ? createPortal(floatingActions, document.body) : floatingActions}

      {/* True A4 Blank White Pages Stack — exact 3×3 Page 1 + thick-padded Document pages */}
      <div className="admit-card-print-area space-y-5">
        {/* PAGE 1: Blank white A4 sheet (210:297), QR at right end of top banner, all form data fits with breathing room */}
        <article className="admit-a4-sheet mx-auto flex aspect-[210/297] w-full max-w-[600px] flex-col bg-white p-4 text-slate-900 shadow-[0_18px_42px_-12px_rgba(15,41,74,0.3)] sm:p-7 print:aspect-auto print:h-[297mm] print:max-w-none print:rounded-none print:p-[16mm] print:shadow-none">
          <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4 print:gap-[6mm]">
            {/* TOP BANNER: Institution details left + generous QR code at right end */}
            <header className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl bg-gradient-to-r from-[#0f294a] via-[#173f73] to-[#1e5091] px-3.5 py-3 text-white sm:gap-4 sm:px-5 sm:py-4 print:rounded-xl print:px-7 print:py-5">
              <div className="min-w-0 flex-1 text-left">
                {institutionTitle && (
                  <h2 className="break-words text-[11px] font-extrabold leading-tight tracking-wide uppercase sm:text-sm print:text-xl">
                    {institutionTitle}
                  </h2>
                )}
                {headerAddressLine && (
                  <p className="mt-0.5 break-words text-[7.5px] font-medium leading-snug text-sky-100 sm:mt-1 sm:text-[9px] print:text-xs">
                    {headerAddressLine}
                  </p>
                )}
                {headerContactParts && (
                  <p className="mt-1 break-words font-mono text-[6.8px] font-semibold leading-snug tracking-wide text-amber-200 sm:text-[8.5px] print:text-[10.5px]">
                    {headerContactParts}
                  </p>
                )}
              </div>

              {qrDataUrl && (
                <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-lg bg-white p-1 shadow-sm sm:h-[90px] sm:w-[90px] print:h-[30mm] print:w-[30mm] print:rounded-xl print:p-1.5">
                  <img
                    src={qrDataUrl}
                    alt="Candidate QR Code"
                    className="h-full w-full object-contain"
                  />
                </div>
              )}

              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 print:h-[2mm]"
              />
            </header>

            {/* UPPER BODY: Photo (Col 1) aligned cleanly with Name, Serial & core info up to Phone (Cols 2–3) */}
            <div className="grid grid-cols-3 items-center gap-x-3 gap-y-2 sm:gap-x-5 print:gap-x-[7mm]">
              <div className="col-start-1">
                {hasPhoto && (
                  <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-slate-50/80 p-1">
                    <img
                      src={item.cameraPhotoUrl}
                      alt={fullName || 'Candidate'}
                      referrerPolicy="no-referrer"
                      className="h-full w-full rounded object-contain"
                    />
                  </div>
                )}
              </div>

              <div className="col-span-2 flex min-w-0 flex-col justify-center gap-2 sm:gap-2.5 print:gap-3.5">
                {(fullName || serialNo) && (
                  <div className="relative pl-2.5 sm:pl-3">
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0.5 left-0 w-1 rounded-full bg-gradient-to-b from-amber-400 via-blue-600 to-indigo-700"
                    />
                    {fullName && (
                      <p className="break-words text-xs font-extrabold leading-tight tracking-tight text-[#0f294a] sm:text-sm print:text-xl">
                        {fullName}
                      </p>
                    )}
                    {serialNo && (
                      <p className="mt-0.5 font-mono text-[8.5px] font-bold tracking-wider text-indigo-700 tabular-nums sm:text-[10px] print:text-xs">
                        #{serialNo}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 content-start gap-x-2.5 gap-y-1.5 sm:gap-x-4 sm:gap-y-2.5 print:gap-x-5 print:gap-y-3">
                  {infoFields.map((field) => (
                    <FieldCell key={field.label} {...field} />
                  ))}
                </div>
              </div>
            </div>

            {/* FULL-WIDTH LOWER SECTION: Divider right below photo level, then Email, School & all remaining details */}
            {(topBelowFields.length > 0 || extraFields.length > 0) && (
              <div className="flex min-h-0 flex-col gap-2 border-t border-slate-200/80 pt-2.5 sm:gap-2.5 sm:pt-3.5 print:gap-3.5 print:pt-4.5">
                {topBelowFields.length > 0 && (
                  <div
                    className={`grid content-start gap-x-3 gap-y-1.5 sm:gap-x-5 sm:gap-y-2 print:gap-x-6 print:gap-y-2.5 ${
                      topBelowFields.length === 2 ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {topBelowFields.map((field) => (
                      <FieldCell key={field.label} {...field} />
                    ))}
                  </div>
                )}

                {extraFields.length > 0 && (
                  <div className="grid grid-cols-3 content-start gap-x-2.5 gap-y-1.5 sm:gap-x-4 sm:gap-y-2 print:gap-x-5 print:gap-y-2.5">
                    {extraFields.map((field) => (
                      <FieldCell key={field.label} {...field} tone="survey" />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </article>

        {/* PAGES 2..5: Blank White A4 Sheet per Uploaded Document, Thick Padding, Bold Title in Top Padding */}
        {docPages.map((page, index) => (
          <DocumentSheetPage
            key={`${page.title}-${index}`}
            title={page.title}
            urls={page.urls}
          />
        ))}
      </div>

      {/* Publish Button Below All Pages (Review page) */}
      {onPublish && (
        <div className="mx-auto flex max-w-[600px] justify-center pt-1 pb-4 print:hidden">
          <button
            type="button"
            disabled={publishBusy}
            onClick={onPublish}
            className="header-btn-3d inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-600 px-7 py-2.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-emerald-500 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {publishBusy ? 'Publishing...' : 'Publish to Form List'}
          </button>
        </div>
      )}
    </div>
  );
}

function DocumentSheetPage({ title, urls }: { title: string; urls: string[] }) {
  const [ratios, setRatios] = useState<Record<number, number>>({});

  const handleLoad = (idx: number, e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const hOverW = img.naturalHeight / img.naturalWidth;
    setRatios((prev) => (prev[idx] === hOverW ? prev : { ...prev, [idx]: hOverW }));
  };

  const loadedValues = Object.values(ratios);
  const avgHOverW =
    loadedValues.length > 0
      ? loadedValues.reduce((sum, val) => sum + val, 0) / loadedValues.length
      : 0.75;
  const splitWidthWise = urls.length === 2 && avgHOverW > 1.0;

  return (
    <article className="admit-a4-sheet relative mx-auto flex aspect-[210/297] w-full max-w-[600px] flex-col overflow-hidden bg-white px-7 pt-14 pb-8 text-slate-900 shadow-[0_18px_42px_-12px_rgba(15,41,74,0.3)] sm:px-10 sm:pt-16 sm:pb-10 print:aspect-auto print:h-[297mm] print:max-w-none print:rounded-none print:px-[20mm] print:pt-[28mm] print:pb-[20mm] print:shadow-none">
      {/* Bold Document Name positioned inside the top padding */}
      <div className="absolute inset-x-7 top-5 flex flex-col items-center sm:inset-x-10 sm:top-6 print:inset-x-[20mm] print:top-[11mm]">
        <h3 className="break-words text-center text-xs font-extrabold tracking-[0.14em] text-[#0f294a] uppercase sm:text-sm print:text-lg">
          {title}
        </h3>
        <span
          aria-hidden="true"
          className="mt-1 h-[3px] w-16 rounded-full bg-gradient-to-r from-[#0f294a] via-blue-600 to-amber-400 print:mt-1.5 print:w-24"
        />
      </div>

      {urls.length === 1 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <img
            src={urls[0]}
            alt={title}
            referrerPolicy="no-referrer"
            onLoad={(e) => handleLoad(0, e)}
            className="h-full w-full object-contain"
          />
        </div>
      ) : (
        <div
          className={`grid min-h-0 flex-1 gap-4 print:gap-[7mm] ${
            splitWidthWise ? 'grid-cols-2 grid-rows-1' : 'grid-cols-1 grid-rows-2'
          }`}
        >
          {urls.slice(0, 2).map((url, idx) => (
            <div
              key={`${title}-${idx}`}
              className="flex min-h-0 min-w-0 items-center justify-center overflow-hidden"
            >
              <img
                src={url}
                alt={title}
                referrerPolicy="no-referrer"
                onLoad={(e) => handleLoad(idx, e)}
                className="h-full w-full object-contain"
              />
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function FieldCell({
  label,
  value,
  mono = false,
  colSpan = 1,
  tone = 'primary',
}: FieldEntry & { tone?: 'primary' | 'survey' }) {
  const cleaned = cleanVal(value);
  if (!cleaned) return null;
  const spanClass =
    colSpan === 3 ? 'col-span-3 min-w-0' : colSpan === 2 ? 'col-span-2 min-w-0' : 'min-w-0';
  return (
    <div className={spanClass}>
      <p
        className={`text-[5.5px] font-bold leading-none tracking-[0.11em] uppercase sm:text-[6.5px] print:text-[8px] ${
          tone === 'survey' ? 'text-indigo-700' : 'text-blue-700'
        }`}
      >
        {label}
      </p>
      <p
        className={`mt-0.5 break-words whitespace-normal font-bold leading-tight text-[#0f294a] ${
          tone === 'survey'
            ? 'text-[6.8px] sm:text-[8.2px] print:text-[9.8px]'
            : 'text-[7.2px] sm:text-[8.6px] print:text-[10.5px]'
        } ${mono ? 'font-mono tracking-wide tabular-nums' : ''}`}
      >
        {cleaned}
      </p>
    </div>
  );
}
