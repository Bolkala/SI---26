import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Moon,
  Sun,
  UserPlus,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useBackendData } from '../context/DataContext';

type AuthMode = 'login' | 'register' | 'forgot';

interface AuthPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onAuthenticated: () => void;
}

export function AuthPage({
  isDark,
  onToggleTheme,
  onAuthenticated,
}: AuthPageProps) {
  const {
    login,
    register,
    checkResetStatus,
    requestPasswordReset,
    completePasswordReset,
    refreshAll,
  } = useBackendData();

  const [mode, setMode] = useState<AuthMode>('login');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login fields
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register fields
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regDepartment, setRegDepartment] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);

  // Forgot password fields
  const [forgotId, setForgotId] = useState('');
  const [forgotReason, setForgotReason] = useState('');
  const [forgotChecked, setForgotChecked] = useState<{
    found: boolean;
    status: 'none' | 'pending' | 'approved' | 'rejected';
    username?: string;
  } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    if (nextMode === 'forgot') {
      setForgotChecked(null);
      if (loginId && !forgotId) {
        setForgotId(loginId);
      }
    }
  };

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const result = await login(loginId, loginPassword);
      if (!result.ok) {
        setErrorMsg(result.message);
        return;
      }
      onAuthenticated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (regPassword !== regConfirm) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await register({
        fullName: regFullName,
        username: regUsername,
        email: regEmail,
        phone: regPhone,
        department: regDepartment,
        password: regPassword,
      });
      if (!result.ok) {
        setErrorMsg(result.message);
        return;
      }
      onAuthenticated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckReset = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!forgotId.trim()) {
      setErrorMsg('Enter your user ID or email.');
      return;
    }
    setSubmitting(true);
    try {
      await refreshAll();
      const status = checkResetStatus(forgotId);
      setForgotChecked(status);
      if (!status.found) {
        setErrorMsg('No account found with that user ID or email.');
      } else if (status.status === 'approved') {
        setSuccessMsg('Admin approved your request. Set your new password below.');
      } else if (status.status === 'pending') {
        setSuccessMsg('Your reset request is pending admin approval.');
      } else if (status.status === 'rejected') {
        setErrorMsg('Your previous reset request was declined. You can send a new request.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendResetRequest = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const result = await requestPasswordReset(forgotId, forgotReason);
      if (!result.ok) {
        setErrorMsg(result.message);
        return;
      }
      setForgotChecked(checkResetStatus(forgotId));
      setSuccessMsg(result.message);
      setForgotReason('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteReset = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await completePasswordReset(forgotId, newPassword);
      if (!result.ok) {
        setErrorMsg(result.message);
        return;
      }
      setLoginId(forgotChecked?.username || forgotId);
      setLoginPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setForgotChecked(null);
      setMode('login');
      setSuccessMsg(result.message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] transition-colors duration-150 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:focus:ring-blue-400/20';

  const labelClass = 'mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300';

  return (
    <div className="app-canvas tile-grid-floor relative flex min-h-screen flex-col">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="plinth-3d inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-xs font-bold tracking-tight text-white"
            style={{ ['--tile-glow' as string]: 'rgba(37, 99, 235, 0.42)' }}
          >
            SI
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            SI - 26
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="header-btn-3d inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:text-blue-600 active:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 dark:border-slate-700/80 dark:from-slate-800 dark:to-slate-900 dark:text-slate-200 dark:hover:border-blue-500/50 dark:hover:text-blue-400 dark:active:text-rose-400"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="card-3d-surface relative w-full max-w-md overflow-hidden rounded-2xl border border-b-[4px] border-slate-200/90 border-b-blue-600/35 bg-gradient-to-b from-white via-white to-slate-50/90 p-6 sm:p-8 dark:border-slate-700/80 dark:border-b-blue-500/45 dark:from-slate-800/95 dark:via-slate-900/95 dark:to-slate-950/95">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-500"
          />

          {mode !== 'forgot' ? (
            <div className="mb-6 flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-700/70 dark:bg-slate-950/60">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-bold transition-all duration-150 ${
                  mode === 'login'
                    ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-bold transition-all duration-150 ${
                  mode === 'register'
                    ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Register</span>
              </button>
            </div>
          ) : (
            <div className="mb-5">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-bold text-slate-600 transition-colors hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Sign In</span>
              </button>
              <div className="mt-4 flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="plinth-3d inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 text-white"
                  style={{ ['--tile-glow' as string]: 'rgba(217, 119, 6, 0.35)' }}
                >
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Forgot Password
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Request admin approval to set a new password
                  </p>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Sign in to SI - 26
                </h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Enter your user ID and password to continue.
                </p>
              </div>

              <div>
                <label htmlFor="login-id" className={labelClass}>
                  User ID or Email
                </label>
                <input
                  id="login-id"
                  type="text"
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="admin"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="cursor-pointer text-xs font-bold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-sky-300"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showLoginPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    className={`${inputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((prev) => !prev)}
                    aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="plinth-3d w-full cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 px-4 py-2.5 text-sm font-bold text-white transition-all duration-150 hover:-translate-y-0.5 hover:from-blue-500 hover:to-indigo-600 active:translate-y-0.5 disabled:opacity-60"
                style={{ ['--tile-glow' as string]: 'rgba(37, 99, 235, 0.35)' }}
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>

              <div className="border-t border-slate-200/80 pt-4 text-center text-xs text-slate-500 dark:border-slate-700/70 dark:text-slate-400">
                <p>
                  Admin: <span className="font-bold text-slate-800 dark:text-slate-200">SI26-AD-001</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">password</span>
                </p>
                <p className="mt-1">
                  HR: <span className="font-bold text-slate-800 dark:text-slate-200">SI26-HR-101</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">password 1</span>
                </p>
                <p className="mt-1">
                  Employee: <span className="font-bold text-slate-800 dark:text-slate-200">SI26-EM-201</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">Aarav Sharma</span>
                </p>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={(e) => void handleRegister(e)} className="space-y-3.5">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Create account
                </h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Register a staff profile synced with your workspace.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-name" className={labelClass}>
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="Full name"
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="reg-username" className={labelClass}>
                    User ID
                  </label>
                  <input
                    id="reg-username"
                    type="text"
                    autoComplete="username"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="e.g. jdoe"
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-email" className={labelClass}>
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@example.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className={labelClass}>
                    Phone
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Phone number"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-dept" className={labelClass}>
                  Department
                </label>
                <input
                  id="reg-dept"
                  type="text"
                  value={regDepartment}
                  onChange={(e) => setRegDepartment(e.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-password" className={labelClass}>
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showRegPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      required
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((prev) => !prev)}
                      aria-label={showRegPw ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      {showRegPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-confirm" className={labelClass}>
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showRegPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Repeat password"
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="plinth-3d w-full cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-teal-600 via-teal-700 to-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition-all duration-150 hover:-translate-y-0.5 hover:from-teal-500 hover:to-emerald-600 active:translate-y-0.5 disabled:opacity-60"
                style={{ ['--tile-glow' as string]: 'rgba(13, 148, 136, 0.35)' }}
              >
                {submitting ? 'Creating account...' : 'Create Account'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              {forgotChecked?.found && forgotChecked.status === 'approved' ? (
                <form onSubmit={(e) => void handleCompleteReset(e)} className="space-y-4">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Account: <span className="font-bold text-slate-900 dark:text-white">{forgotChecked.username}</span>
                  </p>
                  <div>
                    <label htmlFor="new-pw" className={labelClass}>
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        id="new-pw"
                        type={showNewPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        required
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((prev) => !prev)}
                        aria-label={showNewPw ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                      >
                        {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="confirm-new-pw" className={labelClass}>
                      Confirm New Password
                    </label>
                    <input
                      id="confirm-new-pw"
                      type={showNewPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Repeat new password"
                      required
                      className={inputClass}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="plinth-3d w-full cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 px-4 py-2.5 text-sm font-bold text-white transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-60"
                    style={{ ['--tile-glow' as string]: 'rgba(13, 148, 136, 0.35)' }}
                  >
                    {submitting ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleSendResetRequest(e)} className="space-y-4">
                  <div>
                    <label htmlFor="forgot-id" className={labelClass}>
                      User ID or Email
                    </label>
                    <input
                      id="forgot-id"
                      type="text"
                      value={forgotId}
                      onChange={(e) => {
                        setForgotId(e.target.value);
                        setForgotChecked(null);
                      }}
                      placeholder="Enter your user ID"
                      required
                      className={inputClass}
                    />
                  </div>

                  {forgotChecked?.found && forgotChecked.status === 'pending' && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 dark:border-amber-500/35 dark:bg-amber-950/40 dark:text-amber-200">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Waiting for admin approval. After the admin approves your request in their Profile page, click Check Status below.
                      </span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="forgot-reason" className={labelClass}>
                      Note for Admin (optional)
                    </label>
                    <textarea
                      id="forgot-reason"
                      rows={2}
                      value={forgotReason}
                      onChange={(e) => setForgotReason(e.target.value)}
                      placeholder="Brief reason for password reset"
                      className={inputClass}
                    />
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => void handleCheckReset()}
                      disabled={submitting}
                      className="header-btn-3d flex-1 cursor-pointer whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 transition-colors hover:border-blue-400 hover:text-blue-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-blue-400 dark:hover:text-blue-400"
                    >
                      Check Status
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="plinth-3d flex-1 cursor-pointer whitespace-nowrap rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-orange-700 px-4 py-2.5 text-sm font-bold text-white transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-60"
                      style={{ ['--tile-glow' as string]: 'rgba(217, 119, 6, 0.35)' }}
                    >
                      {submitting ? 'Sending...' : 'Send Request'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
