import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Search,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Si26DriveSettingsCard } from '../components/Si26DriveSettingsCard';
import { useBackendData } from '../context/DataContext';
import { getRoleLabel, type PageId, type UserRole } from '../types';

interface AdminPageProps {
  onNavigate: (page: PageId) => void;
}

type RoleFilter = 'all' | UserRole;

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

export function AdminPage({ onNavigate }: AdminPageProps) {
  const { currentUser, accounts, deleteUser, switchToUser } = useBackendData();
  const [membersOpen, setMembersOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const counts = useMemo(() => {
    const admin = accounts.filter((a) => a.role === 'admin').length;
    const hr = accounts.filter((a) => a.role === 'hr').length;
    const employee = accounts.filter((a) => a.role === 'employee').length;
    return { all: accounts.length, admin, hr, employee };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.role !== roleFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        acc.fullName.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.department.toLowerCase().includes(q) ||
        acc.employeeId.toLowerCase().includes(q) ||
        getRoleLabel(acc.role).toLowerCase().includes(q)
      );
    });
  }, [accounts, query, roleFilter]);

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <section className="tile-grid-floor flex flex-1 items-center justify-center px-4 py-12">
        <div className="card-3d-surface w-full max-w-md rounded-2xl border border-slate-200/90 bg-white/95 p-8 text-center dark:border-slate-700/80 dark:bg-slate-900/95">
          <Shield className="mx-auto h-10 w-10 text-rose-500" aria-hidden="true" />
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Only administrators can view and manage accounts.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="plinth-3d mt-6 cursor-pointer rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 px-5 py-2.5 text-sm font-bold text-white"
            style={{ ['--tile-glow' as string]: 'rgba(37, 99, 235, 0.35)' }}
          >
            Back to Home
          </button>
        </div>
      </section>
    );
  }

  const handleOpenAccount = (targetId: string) => {
    const result = switchToUser(targetId);
    if (!result.ok) {
      setFeedback({ kind: 'error', text: result.message });
      return;
    }
    onNavigate('profile');
  };

  const handleDelete = async (targetId: string) => {
    setBusyId(targetId);
    setFeedback(null);
    try {
      const result = await deleteUser(targetId);
      setFeedback({ kind: result.ok ? 'success' : 'error', text: result.message });
      setConfirmId(null);
    } finally {
      setBusyId(null);
    }
  };

  const getAvatarGradient = (role: UserRole): string => {
    if (role === 'admin') return 'from-indigo-600 to-blue-700';
    if (role === 'hr') return 'from-teal-600 to-emerald-700';
    return 'from-blue-600 to-sky-700';
  };

  return (
    <section className="tile-grid-floor flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        {/* Header Card */}
        <div className="card-3d-surface relative overflow-hidden rounded-2xl border border-b-[4px] border-slate-200/90 border-b-indigo-600/35 bg-gradient-to-b from-white via-white to-slate-50/90 p-6 sm:p-7 dark:border-slate-700/80 dark:border-b-indigo-500/45 dark:from-slate-800/95 dark:via-slate-900/95 dark:to-slate-950/95">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500"
          />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span
                aria-hidden="true"
                className="plinth-3d inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-blue-700 text-white"
                style={{ ['--tile-glow' as string]: 'rgba(79, 70, 229, 0.38)' }}
              >
                <Users className="h-6 w-6" />
              </span>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Admin Panel
                </h1>
                <p className="mt-0.5 text-sm text-slate-500 tabular-nums dark:text-slate-400">
                  <span>{counts.all} accounts</span>
                  <span aria-hidden="true"> · </span>
                  <span>{counts.hr} HR</span>
                  <span aria-hidden="true"> · </span>
                  <span>{counts.employee} Employees</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMembersOpen((prev) => !prev)}
              aria-expanded={membersOpen}
              aria-controls="all-members-list"
              className="plinth-3d inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-indigo-600 to-blue-700 px-4 py-2.5 text-sm font-bold text-white transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0.5"
              style={{ ['--tile-glow' as string]: 'rgba(79, 70, 229, 0.35)' }}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>All Members ({counts.all})</span>
              {membersOpen ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {feedback && (
            <div
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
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

        {/* SI-26 Google Drive Storage Settings */}
        <Si26DriveSettingsCard />

        {/* Collapsible All Members List */}
        {membersOpen && (
          <div
            id="all-members-list"
            className="card-3d-surface overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 dark:border-slate-700/80 dark:bg-slate-900/95"
          >
            <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-800">
              <div className="nav-scroll-hide flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-700/70 dark:bg-slate-950/60">
                {(
                  [
                    { id: 'all', label: `All (${counts.all})` },
                    { id: 'admin', label: `Admin (${counts.admin})` },
                    { id: 'hr', label: `HR (${counts.hr})` },
                    { id: 'employee', label: `Employee (${counts.employee})` },
                  ] as { id: RoleFilter; label: string }[]
                ).map((tab) => {
                  const active = roleFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRoleFilter(tab.id)}
                      className={`shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums transition-colors ${
                        active
                          ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search members..."
                  aria-label="Search members"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400"
                />
              </div>
            </div>

            {filteredAccounts.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No matching members found.
              </div>
            ) : (
              <div className="thin-scroll max-h-[55vh] w-full overflow-x-auto overflow-y-auto overscroll-contain">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950">
                    <tr className="border-b border-slate-200 text-xs font-bold text-slate-600 dark:border-slate-800 dark:text-slate-400">
                      <th className="w-16 py-3.5 pl-6 pr-3">S. No.</th>
                      <th className="py-3.5 px-4">User Profile</th>
                      <th className="py-3.5 px-4">Category</th>
                      <th className="w-32 py-3.5 pl-4 pr-6 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/75 dark:divide-slate-800/75">
                    {filteredAccounts.map((acc, index) => {
                      const isSelf = acc.id === currentUser.id;
                      const isConfirming = confirmId === acc.id;
                      const isBusy = busyId === acc.id;
                      return (
                        <tr
                          key={acc.id}
                          className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-3.5 pl-6 pr-3 font-bold text-slate-500 tabular-nums dark:text-slate-400">
                            {index + 1}
                          </td>
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleOpenAccount(acc.id)}
                              title={`Switch to ${acc.fullName}`}
                              className="group flex cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                            >
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br text-xs font-bold text-white ${getAvatarGradient(acc.role)}`}
                              >
                                {acc.avatarUrl ? (
                                  <img
                                    src={acc.avatarUrl}
                                    alt={acc.fullName}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span>{getInitials(acc.fullName || acc.username)}</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate whitespace-nowrap font-bold text-slate-900 transition-colors group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                                  {acc.fullName}
                                  {isSelf ? ' (You)' : ''}
                                </div>
                                <div className="truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                  {acc.employeeId ? `${acc.employeeId} · ` : ''}
                                  {acc.username}
                                  {acc.department ? ` · ${acc.department}` : ''}
                                </div>
                              </div>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-bold">
                            <span
                              className={
                                acc.role === 'admin'
                                  ? 'text-indigo-700 dark:text-indigo-400'
                                  : acc.role === 'hr'
                                    ? 'text-teal-700 dark:text-teal-400'
                                    : 'text-slate-600 dark:text-slate-300'
                              }
                            >
                              {getRoleLabel(acc.role)}
                            </span>
                          </td>
                          <td className="py-3.5 pl-4 pr-6 text-right">
                            {isSelf ? (
                              <span className="text-xs text-slate-400 dark:text-slate-500">
                                Active
                              </span>
                            ) : isConfirming ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDelete(acc.id)}
                                  className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmId(null)}
                                  className="cursor-pointer rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:text-slate-300 dark:hover:text-white"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmId(acc.id)}
                                aria-label={`Remove ${acc.fullName}`}
                                title={`Remove ${acc.fullName}`}
                                className="header-btn-3d inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-rose-500/50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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
