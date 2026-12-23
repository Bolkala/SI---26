import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import institutionLogoImg from '../assets/images/institution_logo_emblem_1797945814110.jpg';
import { useBackendData } from '../context/DataContext';
import { buildMediaFileName, isValidDriveShareUrl, toDriveImageUrl } from '../services/gasApi';

export function InstitutionPage() {
  const { uploadFile, saveInstitutionEntry } = useBackendData();

  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setNotice({ kind: 'error', text: 'Image must be 15 MB or smaller.' });
      return;
    }
    setUploadingImage(true);
    setNotice(null);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const url = await uploadFile(file, {
        folder: 'images',
        personName: title.trim() || 'institution',
        serialNo: 'inst',
        fileKind: 'image',
        fileName: buildMediaFileName(title.trim() || 'institution', 'inst', 'image', ext),
      });
      setImageUrl(url);
      setNotice({ kind: 'success', text: 'Image uploaded to SI-26/images.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Image upload failed.',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSmallVideoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      setNotice({
        kind: 'error',
        text: 'Videos over 20 MB should be pasted as a Google Drive share link below.',
      });
      return;
    }
    setUploadingVideo(true);
    setNotice(null);
    try {
      const ext = file.name.split('.').pop() || 'mp4';
      const url = await uploadFile(file, {
        folder: 'videos',
        personName: title.trim() || 'institution',
        serialNo: 'inst',
        fileKind: 'video',
        fileName: buildMediaFileName(title.trim() || 'institution', 'inst', 'video', ext),
      });
      setVideoUrl(url);
      setNotice({ kind: 'success', text: 'Video uploaded to SI-26/videos.' });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Video upload failed.',
      });
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setNotice({ kind: 'error', text: 'Enter an institution title.' });
      return;
    }
    if (videoUrl.trim() && !isValidDriveShareUrl(videoUrl)) {
      setNotice({
        kind: 'error',
        text: 'Paste a valid Google Drive video link (https://drive.google.com/...).',
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const result = await saveInstitutionEntry({
        title: title.trim(),
        details: details.trim(),
        imageUrl: imageUrl.trim(),
        videoUrl: videoUrl.trim(),
      });
      setNotice({ kind: result.ok ? 'success' : 'error', text: result.message });
      if (result.ok) {
        setTitle('');
        setDetails('');
        setImageUrl('');
        setVideoUrl('');
      }
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white';
  const labelClass =
    'mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300';

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex items-center gap-3">
        <div
          className="plinth-3d h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-amber-400/30 bg-slate-900"
          style={{ ['--tile-glow' as string]: 'rgba(245, 158, 11, 0.28)' }}
        >
          <img
            src={institutionLogoImg}
            alt="Institution"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
          Institution
        </h1>
      </div>

      {notice && (
        <div
          role="status"
          className={`mb-4 flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            notice.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="cursor-pointer p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="card-3d-surface space-y-4 rounded-2xl border border-slate-200/85 bg-white/95 p-5 dark:border-slate-800 dark:bg-slate-900/85"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className={labelClass}>Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Video Link</label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Details</label>
          <textarea
            rows={2}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
              {imageUrl ? (
                <img
                  src={toDriveImageUrl(imageUrl)}
                  alt="Institution preview"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImagePlus className="h-5 w-5 text-slate-400" />
              )}
            </div>
            <label className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {uploadingImage ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={uploadingImage}
                onChange={(e) => void handleImageUpload(e)}
              />
            </label>
            <label className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {uploadingVideo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Video className="h-3.5 w-3.5" />
              )}
              Video
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="sr-only"
                disabled={uploadingVideo}
                onChange={(e) => void handleSmallVideoUpload(e)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving || uploadingImage || uploadingVideo}
            className="header-btn-3d inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-white dark:text-slate-900"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save
          </button>
        </div>
      </form>
    </section>
  );
}
