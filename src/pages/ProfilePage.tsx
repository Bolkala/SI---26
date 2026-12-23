import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Edit3,
  KeyRound,
  LogOut,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useBackendData } from '../context/DataContext';
import { getRoleLabel, type EditableProfileFields, type PageId, type StaffAccount } from '../types';

interface ProfilePageProps {
  onSignedOut: () => void;
  onNavigate?: (page: PageId) => void;
}

function toEditable(user: StaffAccount): EditableProfileFields {
  return {
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    employeeId: user.employeeId,
    department: user.department,
    designation: user.designation,
    institution: user.institution,
    location: user.location,
    dateOfJoining: user.dateOfJoining,
    dateOfBirth: user.dateOfBirth,
    gender: user.gender,
    bloodGroup: user.bloodGroup,
    address: user.address,
    emergencyContactName: user.emergencyContactName,
    emergencyContactPhone: user.emergencyContactPhone,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
  };
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return 'U';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function formatDate(iso: string): string {
  if (!iso) {
    return 'Not set';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function DisplayField({ label, value, tabular }: { label: string; value: string; tabular?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold text-slate-500 dark:text-slate-400">{label}</dt>
      <dd
        className={`mt-1 break-words text-sm font-medium ${
          value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'
        } ${tabular ? 'tabular-nums' : ''}`}
      >
        {value || 'Not provided'}
      </dd>
    </div>
  );
}

export function ProfilePage({ onSignedOut, onNavigate }: ProfilePageProps) {
  const {
    currentUser,
    accounts,
    isImpersonating,
    returnToAdmin,
    updateProfile,
    changeOwnPassword,
    decidePasswordReset,
    uploadFile,
    logout,
  } = useBackendData();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditableProfileFields>(() =>
    currentUser ? toEditable(currentUser) : ({} as EditableProfileFields),
  );
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currPw, setCurrPw] = useState('');
  const [nextPw, setNextPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwFeedback, setPwFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [decisionBusyId, setDecisionBusyId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentUser && !editing) {
      setForm(toEditable(currentUser));
    }
  }, [currentUser, editing]);

  if (!currentUser) {
    return null;
  }

  const resetRequests = accounts
    .filter((acc) => acc.resetStatus !== 'none')
    .sort((a, b) => {
      if (a.resetStatus === 'pending' && b.resetStatus !== 'pending') return -1;
      if (b.resetStatus === 'pending' && a.resetStatus !== 'pending') return 1;
      return (b.resetRequestedAt || '').localeCompare(a.resetRequestedAt || '');
    });

  const handleField = <K extends keyof EditableProfileFields>(
    key: K,
    value: EditableProfileFields[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      setFeedback({ kind: 'error', text: 'Select an image file for your profile photo.' });
      return;
    }
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      const url = await uploadFile(file);
      handleField('avatarUrl', url);
      setFeedback({ kind: 'success', text: 'Photo uploaded. Save profile to keep this change.' });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Photo upload failed.',
      });
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const result = await updateProfile(form);
      setFeedback({ kind: result.ok ? 'success' : 'error', text: result.message });
      if (result.ok) {
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setForm(toEditable(currentUser));
    setEditing(false);
    setFeedback(null);
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPwFeedback(null);
    if (nextPw !== confirmPw) {
      setPwFeedback({ kind: 'error', text: 'New passwords do not match.' });
      return;
    }
    const result = await changeOwnPassword(currPw, nextPw);
    setPwFeedback({ kind: result.ok ? 'success' : 'error', text: result.message });
    if (result.ok) {
      setCurrPw('');
      setNextPw('');
      setConfirmPw('');
      setPasswordOpen(false);
    }
  };

  const handleDecision = async (targetId: string, approve: boolean) => {
    setDecisionBusyId(targetId);
    setAdminFeedback(null);
    try {
      const result = await decidePasswordReset(targetId, approve);
      setAdminFeedback({ kind: result.ok ? 'success' : 'error', text: result.message });
    } finally {
      setDecisionBusyId(null);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] transition-colors duration-150 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:focus:ring-blue-400/20';

  const labelClass = 'mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400';

  const roleLabel = getRoleLabel(currentUser.role);
  const metaParts = [
    currentUser.designation || '',
    currentUser.department || '',
    currentUser.institution || '',
  ].filter(Boolean);

  return (
    <section className="tile-grid-floor flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        {/* Profile Header Card */}
        <div className="card-3d-surface relative overflow-hidden rounded-2xl border border-b-[4px] border-slate-200/90 border-b-blue-600/30 bg-gradient-to-b from-white via-white to-slate-50/90 p-6 sm:p-8 dark:border-slate-700/80 dark:border-b-blue-500/40 dark:from-slate-800/95 dark:via-slate-900/95 dark:to-slate-950/95">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-500"
          />

          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <div className="relative shrink-0">
                <div
                  className="plinth-3d flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-2xl font-bold text-white sm:h-24 sm:w-24"
                  style={{ ['--tile-glow' as string]: 'rgba(37, 99, 235, 0.35)' }}
                >
                  {(editing ? form.avatarUrl : currentUser.avatarUrl) ? (
                    <img
                      src={editing ? form.avatarUrl : currentUser.avatarUrl}
                      alt={currentUser.fullName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{getInitials(currentUser.fullName || currentUser.username)}</span>
                  )}
                </div>
                {editing && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handlePhotoUpload(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingPhoto}
                      aria-label="Upload profile photo"
                      title="Upload profile photo"
                      className="header-btn-3d absolute -right-2 -bottom-2 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-blue-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-blue-400"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>

              <div className="min-w-0">
                <h1 className="truncate text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {currentUser.fullName}
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  <span>@{currentUser.username}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-bold text-blue-700 dark:text-blue-400">{roleLabel}</span>
                </p>
                {metaParts.length > 0 && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {metaParts.join(' · ')}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isImpersonating && (
                <button
                  type="button"
                  onClick={() => {
                    returnToAdmin();
                    onNavigate?.('admin');
                  }}
                  className="plinth-3d inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2.5 text-sm font-bold text-white transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
                  style={{ ['--tile-glow' as string]: 'rgba(217, 119, 6, 0.35)' }}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back to Admin</span>
                </button>
              )}

              {!editing ? (
                <button
                  type="button"
                  onClick={() => {
                    setForm(toEditable(currentUser));
                    setEditing(true);
                    setFeedback(null);
                  }}
                  className="plinth-3d inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 px-4 py-2.5 text-sm font-bold text-white transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
                  style={{ ['--tile-glow' as string]: 'rgba(37, 99, 235, 0.35)' }}
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                  <span>Edit Profile</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={saving}
                    className="header-btn-3d inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-rose-400"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    form="profile-edit-form"
                    disabled={saving || uploadingPhoto}
                    className="plinth-3d inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-teal-600 to-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-60"
                    style={{ ['--tile-glow' as string]: 'rgba(13, 148, 136, 0.35)' }}
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  logout();
                  onSignedOut();
                }}
                className="header-btn-3d inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-500/50 dark:hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {feedback && (
            <div
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              className={`mt-5 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                feedback.kind === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/50 dark:text-rose-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              {feedback.kind === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        {/* Profile Details Form / Read View */}
        <form id="profile-edit-form" onSubmit={(e) => void handleSave(e)} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Personal Information */}
            <div className="card-3d-surface rounded-2xl border border-slate-200/90 bg-white/95 p-6 dark:border-slate-700/80 dark:bg-slate-900/90">
              <h2 className="border-b border-slate-200/80 pb-3 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Personal Information
              </h2>

              {!editing ? (
                <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <DisplayField label="Full Name" value={currentUser.fullName} />
                  <DisplayField label="User ID" value={currentUser.username} />
                  <DisplayField label="Email" value={currentUser.email} />
                  <DisplayField label="Phone" value={currentUser.phone} tabular />
                  <DisplayField label="Date of Birth" value={currentUser.dateOfBirth} tabular />
                  <DisplayField label="Gender" value={currentUser.gender} />
                  <DisplayField label="Blood Group" value={currentUser.bloodGroup} />
                </dl>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prof-fullname" className={labelClass}>Full Name</label>
                    <input
                      id="prof-fullname"
                      type="text"
                      value={form.fullName}
                      onChange={(e) => handleField('fullName', e.target.value)}
                      required
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-username" className={labelClass}>User ID</label>
                    <input
                      id="prof-username"
                      type="text"
                      value={currentUser.username}
                      disabled
                      className={`${inputClass} cursor-not-allowed opacity-60`}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-email" className={labelClass}>Email</label>
                    <input
                      id="prof-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => handleField('email', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-phone" className={labelClass}>Phone</label>
                    <input
                      id="prof-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => handleField('phone', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-dob" className={labelClass}>Date of Birth</label>
                    <input
                      id="prof-dob"
                      type="date"
                      value={form.dateOfBirth}
                      onChange={(e) => handleField('dateOfBirth', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-gender" className={labelClass}>Gender</label>
                    <select
                      id="prof-gender"
                      value={form.gender}
                      onChange={(e) => handleField('gender', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="prof-blood" className={labelClass}>Blood Group</label>
                    <select
                      id="prof-blood"
                      value={form.bloodGroup}
                      onChange={(e) => handleField('bloodGroup', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Work & Institution */}
            <div className="card-3d-surface rounded-2xl border border-slate-200/90 bg-white/95 p-6 dark:border-slate-700/80 dark:bg-slate-900/90">
              <h2 className="border-b border-slate-200/80 pb-3 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Work & Institution
              </h2>

              {!editing ? (
                <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <DisplayField label="Employee ID" value={currentUser.employeeId} tabular />
                  <DisplayField label="Department" value={currentUser.department} />
                  <DisplayField label="Designation" value={currentUser.designation} />
                  <DisplayField label="Institution" value={currentUser.institution} />
                  <DisplayField label="Date of Joining" value={currentUser.dateOfJoining} tabular />
                  <DisplayField label="Work Location" value={currentUser.location} />
                </dl>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prof-empid" className={labelClass}>Employee ID</label>
                    <input
                      id="prof-empid"
                      type="text"
                      value={form.employeeId}
                      onChange={(e) => handleField('employeeId', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-dept" className={labelClass}>Department</label>
                    <input
                      id="prof-dept"
                      type="text"
                      value={form.department}
                      onChange={(e) => handleField('department', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-desig" className={labelClass}>Designation</label>
                    <input
                      id="prof-desig"
                      type="text"
                      value={form.designation}
                      onChange={(e) => handleField('designation', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-inst" className={labelClass}>Institution</label>
                    <input
                      id="prof-inst"
                      type="text"
                      value={form.institution}
                      onChange={(e) => handleField('institution', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-doj" className={labelClass}>Date of Joining</label>
                    <input
                      id="prof-doj"
                      type="date"
                      value={form.dateOfJoining}
                      onChange={(e) => handleField('dateOfJoining', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-loc" className={labelClass}>Work Location</label>
                    <input
                      id="prof-loc"
                      type="text"
                      value={form.location}
                      onChange={(e) => handleField('location', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Address & Emergency Contact */}
            <div className="card-3d-surface rounded-2xl border border-slate-200/90 bg-white/95 p-6 dark:border-slate-700/80 dark:bg-slate-900/90">
              <h2 className="border-b border-slate-200/80 pb-3 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                Address & Emergency Contact
              </h2>

              {!editing ? (
                <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <DisplayField label="Address" value={currentUser.address} />
                  </div>
                  <DisplayField label="Emergency Contact" value={currentUser.emergencyContactName} />
                  <DisplayField label="Emergency Phone" value={currentUser.emergencyContactPhone} tabular />
                </dl>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="prof-address" className={labelClass}>Address</label>
                    <textarea
                      id="prof-address"
                      rows={2}
                      value={form.address}
                      onChange={(e) => handleField('address', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-emname" className={labelClass}>Emergency Contact Name</label>
                    <input
                      id="prof-emname"
                      type="text"
                      value={form.emergencyContactName}
                      onChange={(e) => handleField('emergencyContactName', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-emphone" className={labelClass}>Emergency Contact Phone</label>
                    <input
                      id="prof-emphone"
                      type="tel"
                      value={form.emergencyContactPhone}
                      onChange={(e) => handleField('emergencyContactPhone', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Bio / About */}
            <div className="card-3d-surface rounded-2xl border border-slate-200/90 bg-white/95 p-6 dark:border-slate-700/80 dark:bg-slate-900/90">
              <h2 className="border-b border-slate-200/80 pb-3 text-base font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                About
              </h2>

              <div className="mt-4">
                {!editing ? (
                  <DisplayField label="Bio" value={currentUser.bio} />
                ) : (
                  <div>
                    <label htmlFor="prof-bio" className={labelClass}>Bio</label>
                    <textarea
                      id="prof-bio"
                      rows={4}
                      value={form.bio}
                      onChange={(e) => handleField('bio', e.target.value)}
                      placeholder="Short professional summary"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>

        {/* Account Security / Change Password */}
        <div className="card-3d-surface rounded-2xl border border-slate-200/90 bg-white/95 p-6 dark:border-slate-700/80 dark:bg-slate-900/90">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="plinth-3d inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-700 text-white"
                style={{ ['--tile-glow' as string]: 'rgba(79, 70, 229, 0.32)' }}
              >
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Account Security
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Update your sign-in password at any time.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPasswordOpen((prev) => !prev);
                setPwFeedback(null);
              }}
              className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500/50 dark:hover:text-blue-400"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{passwordOpen ? 'Close' : 'Change Password'}</span>
            </button>
          </div>

          {pwFeedback && (
            <div
              role={pwFeedback.kind === 'error' ? 'alert' : 'status'}
              className={`mt-4 rounded-xl border px-3.5 py-2.5 text-sm ${
                pwFeedback.kind === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/50 dark:text-rose-200'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/50 dark:text-emerald-200'
              }`}
            >
              {pwFeedback.text}
            </div>
          )}

          {passwordOpen && (
            <form
              onSubmit={(e) => void handleChangePassword(e)}
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              <div>
                <label htmlFor="sec-curr-pw" className={labelClass}>Current Password</label>
                <input
                  id="sec-curr-pw"
                  type="password"
                  autoComplete="current-password"
                  value={currPw}
                  onChange={(e) => setCurrPw(e.target.value)}
                  placeholder="Current password"
                  required
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="sec-new-pw" className={labelClass}>New Password</label>
                <input
                  id="sec-new-pw"
                  type="password"
                  autoComplete="new-password"
                  value={nextPw}
                  onChange={(e) => setNextPw(e.target.value)}
                  placeholder="Min 6 characters"
                  required
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="sec-confirm-pw" className={labelClass}>Confirm New Password</label>
                <input
                  id="sec-confirm-pw"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Repeat new password"
                  required
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="plinth-3d cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 to-blue-700 px-4 py-2 text-xs font-bold text-white transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
                  style={{ ['--tile-glow' as string]: 'rgba(79, 70, 229, 0.35)' }}
                >
                  Save New Password
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Admin Panel: Password Reset Requests */}
        {currentUser.role === 'admin' && (
          <div className="card-3d-surface rounded-2xl border border-slate-200/90 bg-white/95 p-6 dark:border-slate-700/80 dark:bg-slate-900/90">
            <div className="flex items-center gap-3 border-b border-slate-200/80 pb-3 dark:border-slate-800">
              <span
                aria-hidden="true"
                className="plinth-3d inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-700 text-white"
                style={{ ['--tile-glow' as string]: 'rgba(217, 119, 6, 0.32)' }}
              >
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Password Reset Requests
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Approve or decline staff requests to set a new password.
                </p>
              </div>
            </div>

            {adminFeedback && (
              <div
                role={adminFeedback.kind === 'error' ? 'alert' : 'status'}
                className={`mt-4 rounded-xl border px-3.5 py-2.5 text-sm ${
                  adminFeedback.kind === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/50 dark:text-rose-200'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/50 dark:text-emerald-200'
                }`}
              >
                {adminFeedback.text}
              </div>
            )}

            {resetRequests.length === 0 ? (
              <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                No password reset requests at the moment.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2.5 pr-4">User</th>
                      <th className="py-2.5 pr-4">Reason</th>
                      <th className="py-2.5 pr-4">Requested</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    {resetRequests.map((req) => (
                      <tr key={req.id}>
                        <td className="py-3 pr-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {req.fullName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            @{req.username}
                            {req.email ? ` · ${req.email}` : ''}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">
                          {req.resetReason || 'No note provided'}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {formatDate(req.resetRequestedAt)}
                        </td>
                        <td className="py-3 pr-4 text-xs font-bold">
                          <span
                            className={
                              req.resetStatus === 'approved'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : req.resetStatus === 'rejected'
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {req.resetStatus === 'approved'
                              ? 'Approved'
                              : req.resetStatus === 'rejected'
                                ? 'Declined'
                                : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={decisionBusyId === req.id || req.resetStatus === 'approved'}
                              onClick={() => void handleDecision(req.id, true)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              disabled={decisionBusyId === req.id || req.resetStatus === 'rejected'}
                              onClick={() => void handleDecision(req.id, false)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-950/40"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Decline</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
