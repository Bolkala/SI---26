import {
  CheckCircle2,
  ClipboardList,
  Loader2,
  ShieldCheck,
  Sparkles,
  Undo2,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  consumeNextDraftApplicant,
  INDIAN_STATES,
  type ApplicantFormData,
} from '../assets/draftPipelineImages';
import { AdmitCard } from '../components/AdmitCard';
import { useBackendData } from '../context/DataContext';
import { usePipeline, type PipelineItem } from '../context/PipelineContext';
import {
  buildMediaFileName,
  deleteDraftItemOnDrive,
  fileToBase64,
  isValidDriveShareUrl,
  sourceToBase64,
  uploadFileToDrive,
  uploadSurveyReportPdf,
} from '../services/gasApi';
import { generateSurveyReportPdfBase64 } from '../utils/exportAdmitPdf';

const EMPTY_FORM: ApplicantFormData = {
  fullName: '',
  guardianName: '',
  schoolName: '',
  age: '',
  dob: '',
  gender: 'Male',
  category: 'General',
  state: 'Maharashtra',
  city: '',
  phone: '',
  email: '',
  address: '',
  examCenter: '',
  bloodGroup: '',
  currentClass: '',
  preferredLanguage: '',
  guardianPhone: '',
  annualIncome: '',
  hasInternet: '',
  deviceAvailable: '',
  transportMode: '',
  scholarshipStatus: '',
  healthIssue: '',
  careerGoal: '',
  surveyRemarks: '',
};

const DOC_PREVIEW_LABELS: { key: 'aadhar' | 'marksheet' | 'pan' | 'schoolCert'; label: string }[] = [
  { key: 'aadhar', label: 'Aadhar' },
  { key: 'marksheet', label: 'Marksheet' },
  { key: 'pan', label: 'PAN' },
  { key: 'schoolCert', label: 'School Cert' },
];

export function FormPage() {
  const { items, submitForm, returnToDocuments, updatePipelineDriveMeta } = usePipeline();
  const { currentUser, saveFieldRecord, updateFieldRecordBySerial } = useBackendData();

  const pendingQueue = useMemo(
    () =>
      [...items]
        .filter((item) => item.stage === 'pending_form')
        .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)),
    [items],
  );

  const submittedList = useMemo(
    () =>
      [...items]
        .filter((item) => item.stage === 'submitted_review' && item.formData)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [items],
  );

  const [selectedId, setSelectedId] = useState<string>('');
  const [form, setForm] = useState<ApplicantFormData>({ ...EMPTY_FORM });
  const [videoUrl, setVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [activeAdmitItem, setActiveAdmitItem] = useState<PipelineItem | null>(null);
  const [zoomImage, setZoomImage] = useState<{ src: string; title: string } | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const activeItem = useMemo(() => {
    if (!pendingQueue.length) return null;
    return pendingQueue.find((item) => item.id === selectedId) ?? pendingQueue[0];
  }, [pendingQueue, selectedId]);

  useEffect(() => {
    if (!activeItem) {
      setSelectedId('');
      return;
    }
    if (activeItem.id !== selectedId) {
      setSelectedId(activeItem.id);
    }
    setForm(
      activeItem.formData
        ? { ...EMPTY_FORM, ...activeItem.formData }
        : { ...EMPTY_FORM },
    );
    setVideoUrl(activeItem.videoUrl ?? '');
    setVideoFile(null);
    setReturnReason('');
  }, [activeItem?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateField = <K extends keyof ApplicantFormData>(key: K, value: ApplicantFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleVideoFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setFeedback({
        kind: 'error',
        text: 'Videos over 20 MB should be pasted as a Google Drive share link.',
      });
      return;
    }
    setVideoFile(file);
    setFeedback({ kind: 'success', text: `Video ready: ${file.name} (saves to SI-26/videos on submit).` });
  };

  const handleAutoFill = () => {
    const next = consumeNextDraftApplicant();
    if (next.exhausted || !next.data) {
      setFeedback({
        kind: 'error',
        text: 'Draft person data is empty. Refill it in Admin Panel → Draft Queue.',
      });
      return;
    }
    setForm(next.data);
    setFeedback({ kind: 'success', text: `Loaded from draft (${next.remaining} left).` });
    void deleteDraftItemOnDrive({
      draftKey: next.draftKey,
      category: 'person',
      fileName: next.fileName,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;

    const required: (keyof ApplicantFormData)[] = [
      'fullName',
      'schoolName',
      'age',
      'state',
      'phone',
    ];
    const missing = required.some((field) => !String(form[field] ?? '').trim());
    if (missing) {
      setFeedback({
        kind: 'error',
        text: 'Please fill Name, School, Age, State, and Phone Number (or press Auto Fill).',
      });
      return;
    }

    const chosenVideoFile = videoFile;
    const chosenVideoLink = videoUrl.trim();
    if (chosenVideoLink && !isValidDriveShareUrl(chosenVideoLink)) {
      setFeedback({
        kind: 'error',
        text: 'Paste a valid Google Drive or GitHub video link (https://...).',
      });
      return;
    }

    const updated = submitForm(
      activeItem.id,
      {
        ...form,
        fullName: form.fullName.trim(),
        guardianName: form.guardianName.trim(),
        schoolName: form.schoolName.trim(),
        age: form.age.trim(),
        dob: form.dob.trim(),
        state: form.state.trim(),
        city: form.city.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        examCenter: form.examCenter.trim(),
        bloodGroup: (form.bloodGroup ?? '').trim(),
        currentClass: (form.currentClass ?? '').trim(),
        preferredLanguage: (form.preferredLanguage ?? '').trim(),
        guardianPhone: (form.guardianPhone ?? '').trim(),
        annualIncome: (form.annualIncome ?? '').trim(),
        hasInternet: (form.hasInternet ?? '').trim(),
        deviceAvailable: (form.deviceAvailable ?? '').trim(),
        transportMode: (form.transportMode ?? '').trim(),
        scholarshipStatus: (form.scholarshipStatus ?? '').trim(),
        healthIssue: (form.healthIssue ?? '').trim(),
        careerGoal: (form.careerGoal ?? '').trim(),
        surveyRemarks: (form.surveyRemarks ?? '').trim(),
      },
      currentUser?.fullName ?? '',
    );

    if (updated) {
      const personName = updated.formData?.fullName ?? `Applicant_${updated.serialNo}`;
      const serialNo = updated.serialNo;

      setFeedback({
        kind: 'success',
        text: `Submitted #${serialNo}`,
      });

      // Best-effort sync to Google Sheet Records tab immediately (updated with Drive URLs once uploads finish)
      try {
        await saveFieldRecord({
          kind: 'form',
          serialNo: updated.serialNo,
          title: updated.formData?.fullName ?? `Applicant #${updated.serialNo}`,
          projectName: 'SI - 26',
          workName: 'Survey Report',
          status: 'Submitted for Review',
          photoUrl: updated.cameraPhotoUrl.startsWith('data:') ? '' : updated.cameraPhotoUrl,
          docsUrl: '',
          videoUrl: chosenVideoLink,
          redFlag: false,
          note: `${updated.formData?.schoolName ?? ''} • ${updated.formData?.city ?? ''}, ${updated.formData?.state ?? ''}`,
          formFields: {
            fullName: updated.formData?.fullName ?? '',
            guardianName: updated.formData?.guardianName ?? '',
            schoolName: updated.formData?.schoolName ?? '',
            age: updated.formData?.age ?? '',
            dob: updated.formData?.dob ?? '',
            gender: updated.formData?.gender ?? '',
            category: updated.formData?.category ?? '',
            state: updated.formData?.state ?? '',
            city: updated.formData?.city ?? '',
            phone: updated.formData?.phone ?? '',
            email: updated.formData?.email ?? '',
            address: updated.formData?.address ?? '',
            examCenter: updated.formData?.examCenter ?? '',
            bloodGroup: updated.formData?.bloodGroup ?? '',
            currentClass: updated.formData?.currentClass ?? '',
            preferredLanguage: updated.formData?.preferredLanguage ?? '',
            guardianPhone: updated.formData?.guardianPhone ?? '',
            annualIncome: updated.formData?.annualIncome ?? '',
            hasInternet: updated.formData?.hasInternet ?? '',
            deviceAvailable: updated.formData?.deviceAvailable ?? '',
            transportMode: updated.formData?.transportMode ?? '',
            scholarshipStatus: updated.formData?.scholarshipStatus ?? '',
            healthIssue: updated.formData?.healthIssue ?? '',
            careerGoal: updated.formData?.careerGoal ?? '',
            surveyRemarks: updated.formData?.surveyRemarks ?? '',
          },
        });
      } catch {
        // Local Survey Report remains safely saved
      }

      // Background upload: images -> SI-26/images, video -> SI-26/videos, unpublished PDF -> SI-26/draft
      void (async () => {
        const driveUrls: string[] = [];
        const driveFileNames: string[] = [];
        let finalPhotoUrl = '';
        let finalVideoUrl = chosenVideoLink;
        let finalVideoFileName = '';

        const photoFileName = buildMediaFileName(personName, serialNo, 'photo', 'jpg');
        const photoEncoded = await sourceToBase64(updated.cameraPhotoUrl);
        if (photoEncoded) {
          try {
            const actualName = buildMediaFileName(personName, serialNo, 'photo', photoEncoded.ext);
            const res = await uploadFileToDrive({
              base64: photoEncoded.base64,
              mimeType: photoEncoded.mimeType,
              fileName: actualName,
              folder: 'images',
              personName,
              serialNo,
              fileKind: 'photo',
            });
            finalPhotoUrl = res.url;
            driveUrls.push(res.url);
            driveFileNames.push(res.fileName ?? actualName);
          } catch {
            driveFileNames.push(photoFileName);
          }
        }

        const docSlots: Array<'aadhar' | 'marksheet' | 'pan' | 'schoolCert'> = [
          'aadhar',
          'marksheet',
          'pan',
          'schoolCert',
        ];
        for (const slot of docSlots) {
          const list = updated.documents[slot] ?? [];
          for (let i = 0; i < list.length; i += 1) {
            const enc = await sourceToBase64(list[i]);
            if (!enc) continue;
            const actualName = buildMediaFileName(personName, serialNo, `${slot}_${i + 1}`, enc.ext);
            try {
              const res = await uploadFileToDrive({
                base64: enc.base64,
                mimeType: enc.mimeType,
                fileName: actualName,
                folder: 'images',
                personName,
                serialNo,
                fileKind: `${slot}_${i + 1}`,
              });
              driveUrls.push(res.url);
              driveFileNames.push(res.fileName ?? actualName);
            } catch {
              // Non-blocking
            }
          }
        }

        if (chosenVideoFile) {
          setUploadingVideo(true);
          try {
            const ext = chosenVideoFile.name.split('.').pop() || 'mp4';
            const videoName = buildMediaFileName(personName, serialNo, 'video', ext);
            const base64 = await fileToBase64(chosenVideoFile);
            const res = await uploadFileToDrive({
              base64,
              mimeType: chosenVideoFile.type || 'video/mp4',
              fileName: videoName,
              folder: 'videos',
              personName,
              serialNo,
              fileKind: 'video',
            });
            finalVideoUrl = res.url;
            finalVideoFileName = res.fileName ?? videoName;
          } catch {
            // Non-blocking
          } finally {
            setUploadingVideo(false);
          }
        }

        let draftReportUrl = '';
        let draftReportFileName = '';
        try {
          const pdfPayload = await generateSurveyReportPdfBase64(updated);
          if (pdfPayload) {
            const pdfRes = await uploadSurveyReportPdf({
              base64: pdfPayload.base64,
              personName,
              serialNo,
              folder: 'draft',
            });
            draftReportUrl = pdfRes.url;
            draftReportFileName = pdfRes.fileName ?? '';
          }
        } catch {
          // Non-blocking
        }

        updatePipelineDriveMeta(updated.id, {
          driveImageUrls: driveUrls.length > 0 ? driveUrls : updated.driveImageUrls,
          driveImageFileNames:
            driveFileNames.length > 0 ? driveFileNames : updated.driveImageFileNames,
          videoUrl: finalVideoUrl || updated.videoUrl,
          videoFileName: finalVideoFileName || updated.videoFileName,
          draftReportUrl: draftReportUrl || updated.draftReportUrl,
          draftReportFileName: draftReportFileName || updated.draftReportFileName,
        });

        if (finalPhotoUrl || finalVideoUrl) {
          await updateFieldRecordBySerial(serialNo, {
            ...(finalPhotoUrl ? { photoUrl: finalPhotoUrl } : {}),
            ...(finalVideoUrl ? { videoUrl: finalVideoUrl } : {}),
          });
        }
      })();
    }

    const nextItem = pendingQueue.find((item) => item.id !== activeItem.id);
    setSelectedId(nextItem?.id ?? '');
    setForm({ ...EMPTY_FORM });
    setVideoUrl('');
    setVideoFile(null);
  };

  const handleReturnToDocuments = () => {
    if (!activeItem) return;
    returnToDocuments(
      activeItem.id,
      returnReason.trim() || 'Please check and re-upload required documents.',
    );
    setFeedback({
      kind: 'success',
      text: `Serial #${activeItem.serialNo} returned to Documents section for editing.`,
    });
    const nextItem = pendingQueue.find((item) => item.id !== activeItem.id);
    setSelectedId(nextItem?.id ?? '');
    setReturnReason('');
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header & Pending Queue Strip */}
      <section className="card-3d-surface rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="plinth-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 text-white [--tile-glow:rgba(124,58,237,0.35)]">
              <ClipboardList className="h-5 w-5" />
            </div>
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Form ({pendingQueue.length})
            </h1>
          </div>

          {activeItem && (
            <button
              type="button"
              onClick={handleAutoFill}
              className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Auto Fill
            </button>
          )}
        </div>

        {pendingQueue.length > 0 && (
          <div className="thin-scroll mt-4 flex gap-2.5 overflow-x-auto pb-1">
            {pendingQueue.map((item) => {
              const isActive = activeItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setFeedback(null);
                  }}
                  className={`flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition-all ${
                    isActive
                      ? 'border-violet-600 bg-violet-50 ring-2 ring-violet-500/25 dark:border-violet-500 dark:bg-violet-950/50'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/70'
                  }`}
                >
                  <img
                    src={item.cameraPhotoUrl}
                    alt={`Serial ${item.serialNo}`}
                    className="h-10 w-8 rounded object-cover object-top"
                  />
                  <div>
                    <p className="font-mono text-xs font-black tracking-wider text-slate-900 dark:text-white">
                      #{item.serialNo}
                    </p>
                    <p className="text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                      Ready for Form
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.kind === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Active Form Section */}
      {!activeItem ? (
        <section className="card-3d-surface rounded-2xl border border-dashed border-slate-300 bg-white/80 py-10 text-center dark:border-slate-700 dark:bg-slate-900/60">
          <ClipboardList className="mx-auto mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            No pending items
          </p>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="card-3d-surface overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/90"
        >
          {/* Read-only Attachments Strip */}
          <div className="border-b border-slate-100 bg-slate-50/70 p-3.5 sm:px-5 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="mb-2">
              <span className="font-mono text-sm font-black tracking-[0.14em] text-slate-900 dark:text-white">
                #{activeItem.serialNo}
              </span>
            </div>
            <div className="thin-scroll flex items-center gap-3 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() =>
                  setZoomImage({
                    src: activeItem.cameraPhotoUrl,
                    title: `Camera Photo — Serial #${activeItem.serialNo}`,
                  })
                }
                className="shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 border-blue-500/70 bg-white text-center shadow-xs"
              >
                <img
                  src={activeItem.cameraPhotoUrl}
                  alt="Candidate"
                  className="h-16 w-14 object-cover object-top"
                />
                <p className="bg-blue-600 py-0.5 text-[9px] font-bold text-white uppercase">Photo</p>
              </button>

              {DOC_PREVIEW_LABELS.flatMap((doc) => {
                const list = activeItem.documents[doc.key] ?? [];
                return list.map((src, idx) => (
                  <button
                    key={`${doc.key}-${idx}`}
                    type="button"
                    onClick={() =>
                      setZoomImage({
                        src,
                        title: `${doc.label}${list.length > 1 ? ` (${idx + 1})` : ''} — #${activeItem.serialNo}`,
                      })
                    }
                    className="shrink-0 cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-white text-center shadow-xs hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <img src={src} alt={doc.label} className="h-16 w-20 object-cover" />
                    <p className="bg-slate-800 py-0.5 text-[9px] font-bold text-white uppercase">
                      {doc.label}
                      {list.length > 1 ? ` ${idx + 1}` : ''}
                    </p>
                  </button>
                ));
              })}
            </div>
          </div>

          {/* Form Fields */}
          <div className="space-y-4 p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormInput
                label="Full Name *"
                value={form.fullName}
                onChange={(v) => updateField('fullName', v)}
                placeholder="e.g. Aarav Kulkarni"
              />
              <FormInput
                label="Guardian / Parent Name"
                value={form.guardianName}
                onChange={(v) => updateField('guardianName', v)}
                placeholder="e.g. Rajeshwar Kulkarni"
              />
              <FormInput
                label="School / Institution *"
                value={form.schoolName}
                onChange={(v) => updateField('schoolName', v)}
                placeholder="e.g. St. Xavier Senior Secondary"
              />
              <FormInput
                label="Age *"
                type="number"
                value={form.age}
                onChange={(v) => updateField('age', v)}
                placeholder="e.g. 18"
              />
              <FormInput
                label="Date of Birth"
                type="date"
                value={form.dob}
                onChange={(v) => updateField('dob', v)}
              />

              <label className="block space-y-1">
                <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
                  Gender
                </span>
                <select
                  value={form.gender}
                  onChange={(e) =>
                    updateField('gender', e.target.value as ApplicantFormData['gender'])
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
                  Category
                </span>
                <select
                  value={form.category}
                  onChange={(e) =>
                    updateField('category', e.target.value as ApplicantFormData['category'])
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="General">General</option>
                  <option value="OBC">OBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="EWS">EWS</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
                  State *
                </span>
                <select
                  value={form.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <FormInput
                label="City"
                value={form.city}
                onChange={(v) => updateField('city', v)}
                placeholder="e.g. Pune"
              />
              <FormInput
                label="Phone Number *"
                value={form.phone}
                onChange={(v) => updateField('phone', v)}
                placeholder="+91 98XXXXXXXX"
              />
              <FormInput
                label="Email Address"
                type="email"
                value={form.email}
                onChange={(v) => updateField('email', v)}
                placeholder="student@example.in"
              />
              <FormInput
                label="Exam / Verification Centre"
                value={form.examCenter}
                onChange={(v) => updateField('examCenter', v)}
                placeholder="SI - 26 Regional Hall"
              />
              <div className="sm:col-span-2 lg:col-span-3">
                <FormInput
                  label="Residential Address"
                  value={form.address}
                  onChange={(v) => updateField('address', v)}
                  placeholder="House no., street, city, state"
                />
              </div>
            </div>

            {/* Survey Questions Subsection */}
            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <h2 className="text-xs font-extrabold tracking-wider text-indigo-700 uppercase dark:text-indigo-300">
                Survey Questions
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <FormSelect
                  label="Current Class / Level"
                  value={form.currentClass ?? ''}
                  onChange={(v) => updateField('currentClass', v)}
                  options={['Class 10', 'Class 11', 'Class 12', 'Undergraduate', 'Diploma']}
                />
                <FormSelect
                  label="Blood Group"
                  value={form.bloodGroup ?? ''}
                  onChange={(v) => updateField('bloodGroup', v)}
                  options={['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']}
                />
                <FormSelect
                  label="Preferred Language"
                  value={form.preferredLanguage ?? ''}
                  onChange={(v) => updateField('preferredLanguage', v)}
                  options={[
                    'English',
                    'Hindi',
                    'Bengali',
                    'Marathi',
                    'Tamil',
                    'Telugu',
                    'Kannada',
                    'Malayalam',
                  ]}
                />
                <FormInput
                  label="Guardian Phone"
                  value={form.guardianPhone ?? ''}
                  onChange={(v) => updateField('guardianPhone', v)}
                  placeholder="+91 97XXXXXXXX"
                />
                <FormSelect
                  label="Annual Family Income"
                  value={form.annualIncome ?? ''}
                  onChange={(v) => updateField('annualIncome', v)}
                  options={['Below ₹1L', '₹1L – ₹3L', '₹3L – ₹6L', '₹6L – ₹10L', 'Above ₹10L']}
                />
                <FormSelect
                  label="Home Internet Access"
                  value={form.hasInternet ?? ''}
                  onChange={(v) => updateField('hasInternet', v)}
                  options={['Yes', 'No']}
                />
                <FormSelect
                  label="Device Available"
                  value={form.deviceAvailable ?? ''}
                  onChange={(v) => updateField('deviceAvailable', v)}
                  options={['Smartphone', 'Laptop', 'Tablet', 'Desktop', 'Shared Device']}
                />
                <FormSelect
                  label="Mode of Transport"
                  value={form.transportMode ?? ''}
                  onChange={(v) => updateField('transportMode', v)}
                  options={['Bus', 'Bicycle', 'Walk', 'Metro', 'Two-Wheeler']}
                />
                <FormSelect
                  label="Scholarship Status"
                  value={form.scholarshipStatus ?? ''}
                  onChange={(v) => updateField('scholarshipStatus', v)}
                  options={['Applied', 'Receiving', 'Not Applied']}
                />
                <FormSelect
                  label="Health / Vision Note"
                  value={form.healthIssue ?? ''}
                  onChange={(v) => updateField('healthIssue', v)}
                  options={['None', 'Wears Specs', 'Mild Asthma', 'Seasonal Allergy', 'Other']}
                />
                <FormInput
                  label="Career Goal"
                  value={form.careerGoal ?? ''}
                  onChange={(v) => updateField('careerGoal', v)}
                  placeholder="e.g. Engineering, Medicine"
                />
                <div className="sm:col-span-2 lg:col-span-3">
                  <FormInput
                    label="Survey Remarks"
                    value={form.surveyRemarks ?? ''}
                    onChange={(v) => updateField('surveyRemarks', v)}
                    placeholder="Additional observation or candidate requirement"
                  />
                </div>
                <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-end lg:col-span-3">
                  <div className="flex-1">
                    <FormInput
                      label="Video Link (Google Drive, 50MB+)"
                      type="url"
                      value={videoUrl}
                      onChange={setVideoUrl}
                      placeholder="https://drive.google.com/file/d/.../view"
                    />
                  </div>
                  <label className="header-btn-3d inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {uploadingVideo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Video className="h-3.5 w-3.5" />
                    )}
                    {videoFile ? videoFile.name.slice(0, 18) : 'Upload Video'}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      className="sr-only"
                      disabled={uploadingVideo}
                      onChange={handleVideoFileSelect}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center dark:border-slate-800">
              <input
                type="text"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Return note"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleReturnToDocuments}
                  className="header-btn-3d inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Return
                </button>

                <button
                  type="submit"
                  className="header-btn-3d inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Submit
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Pending Review List (click to open A4 Admit Card) */}
      {submittedList.length > 0 && (
        <section className="card-3d-surface rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Pending ({submittedList.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {submittedList.map((item) => {
              const employeeName = (item.submittedBy || item.capturedBy || '').trim();
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveAdmitItem(item)}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left transition-all hover:border-amber-400 hover:bg-amber-50/40 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-amber-600"
                >
                  <img
                    src={item.cameraPhotoUrl}
                    alt={item.formData?.fullName ?? ''}
                    className="h-14 w-11 shrink-0 rounded-lg border border-slate-200 object-cover object-top dark:border-slate-700"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {item.formData?.fullName}
                      </p>
                      {item.serialNo && (
                        <p className="font-mono text-[10.5px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                          #{item.serialNo}
                        </p>
                      )}
                    </div>
                    <span className="self-end truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {employeeName}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* A4 PDF Viewer Modal */}
      {activeAdmitItem && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm sm:p-6 print:static print:overflow-visible print:bg-white print:p-0"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveAdmitItem(null)}
        >
          <div
            className="mx-auto max-w-[660px] rounded-2xl bg-slate-200/95 p-3 shadow-2xl sm:p-4 dark:bg-slate-900 print:max-w-none print:bg-white print:p-0 print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            <AdmitCard item={activeAdmitItem} onClose={() => setActiveAdmitItem(null)} />
          </div>
        </div>
      )}

      {/* Lightbox for previewing Photo/Documents */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          onClick={() => setZoomImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-white">
              <p className="text-xs font-bold">{zoomImage.title}</p>
              <button
                type="button"
                onClick={() => setZoomImage(null)}
                aria-label="Close preview"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center bg-slate-950 p-3">
              <img
                src={zoomImage.src}
                alt={zoomImage.title}
                className="max-h-[70vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FormInput({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
      />
    </label>
  );
}

function FormSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
      >
        <option value="">Select...</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </label>
  );
}
