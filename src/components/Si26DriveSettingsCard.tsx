import {
  AlertCircle,
  CheckCircle2,
  DatabaseBackup,
  FolderGit2,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getDraftQueueStats, resetDraftQueue } from '../assets/draftPipelineImages';
import { useBackendData } from '../context/DataContext';
import {
  ensureSi26Folders,
  getLastBackupAt,
  getNextBackupAt,
} from '../services/gasApi';
import {
  clearGithubRepoConfig,
  createGithubRepoApi,
  fetchGithubRepos,
  getGithubAuthStatus,
  getGithubAuthUrl,
  getGithubRepoConfig,
  isTrustedOAuthOrigin,
  logoutGithub,
  setGithubRepoConfig,
  type GithubAuthStatus,
  type GithubRepoConfig,
  type GithubRepoSummary,
} from '../services/githubApi';

function formatTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function Si26DriveSettingsCard() {
  const { runSi26BackupNow, syncAllToCloud, syncDraftsToDriveNow } = useBackendData();

  const [lastBackup, setLastBackup] = useState<string | null>(() => getLastBackupAt());
  const [nextBackup, setNextBackup] = useState<string | null>(() => getNextBackupAt());
  const [draftStats, setDraftStats] = useState(() => getDraftQueueStats());
  const [backupBusy, setBackupBusy] = useState(false);

  // GitHub OAuth & repository state
  const [auth, setAuth] = useState<GithubAuthStatus>({
    connected: false,
    configured: true,
    user: null,
  });
  const [connecting, setConnecting] = useState(false);
  const [repos, setRepos] = useState<GithubRepoSummary[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [activeRepo, setActiveRepo] = useState<GithubRepoConfig | null>(() => getGithubRepoConfig());
  const [selectedRepoKey, setSelectedRepoKey] = useState<string>(() => {
    const cfg = getGithubRepoConfig();
    return cfg ? `${cfg.owner}/${cfg.repo}` : '';
  });
  const [newRepoName, setNewRepoName] = useState('si-26-data');
  const [newRepoPrivate, setNewRepoPrivate] = useState(true);
  const [creatingRepo, setCreatingRepo] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadRepos = useCallback(async () => {
    setLoadingRepos(true);
    try {
      const list = await fetchGithubRepos();
      setRepos(list);
      setSelectedRepoKey((prev) => {
        if (prev && list.some((r) => r.fullName === prev)) return prev;
        const stored = getGithubRepoConfig();
        if (stored && list.some((r) => r.fullName === `${stored.owner}/${stored.repo}`)) {
          return `${stored.owner}/${stored.repo}`;
        }
        return list[0]?.fullName ?? '';
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not load GitHub repositories.',
      });
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    const status = await getGithubAuthStatus();
    setAuth(status);
    if (status.connected) {
      await loadRepos();
    }
  }, [loadRepos]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setFeedback({ kind: 'success', text: 'GitHub connected.' });
        void refreshAuth();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setFeedback({
          kind: 'error',
          text: String(event.data?.error || 'GitHub authentication failed.'),
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [refreshAuth, stopPolling]);

  const handleConnectGithub = async () => {
    setFeedback(null);
    setConnecting(true);
    try {
      const url = await getGithubAuthUrl();
      const popup = window.open(url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setConnecting(false);
        setFeedback({
          kind: 'error',
          text: 'Please allow popups for this site to connect GitHub.',
        });
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        const status = await getGithubAuthStatus();
        setAuth(status);
        if (status.connected) {
          setFeedback({ kind: 'success', text: 'GitHub connected.' });
          await loadRepos();
        }
      }, 500);
    } catch (err) {
      setConnecting(false);
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'GitHub connection failed.',
      });
    }
  };

  const handleDisconnectGithub = async () => {
    try {
      await logoutGithub();
    } catch {
      // Ignore logout network failure
    }
    clearGithubRepoConfig();
    setActiveRepo(null);
    setRepos([]);
    setAuth((prev) => ({ ...prev, connected: false, user: null }));
    setFeedback({ kind: 'success', text: 'Disconnected from GitHub.' });
  };

  const activateAndMigrate = async (cfg: GithubRepoConfig) => {
    setMigrating(true);
    setFeedback(null);
    try {
      setGithubRepoConfig(cfg);
      setActiveRepo(cfg);
      await ensureSi26Folders();
      const syncRes = await syncAllToCloud();
      try {
        localStorage.setItem('si26_drive_migrated_v1', new Date().toISOString());
        localStorage.removeItem('si26_draft_drive_seeded_v1');
      } catch {
        // ignore storage errors
      }
      await syncDraftsToDriveNow();
      const backupRes = await runSi26BackupNow();
      setLastBackup(getLastBackupAt());
      setNextBackup(getNextBackupAt());
      setFeedback({
        kind: syncRes.ok && backupRes.ok ? 'success' : 'error',
        text: `SI-26 folders created in ${cfg.owner}/${cfg.repo} (${cfg.branch}) — data, drafts, and backup synced.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to initialize SI-26 on GitHub.',
      });
    } finally {
      setMigrating(false);
    }
  };

  const handleCreateRepo = async () => {
    const clean = newRepoName.trim();
    if (!clean) {
      setFeedback({ kind: 'error', text: 'Enter a repository name.' });
      return;
    }
    setCreatingRepo(true);
    setFeedback(null);
    try {
      const repo = await createGithubRepoApi(clean, newRepoPrivate);
      setRepos((prev) => [repo, ...prev.filter((r) => r.fullName !== repo.fullName)]);
      setSelectedRepoKey(repo.fullName);
      await activateAndMigrate({
        owner: repo.owner,
        repo: repo.name,
        branch: repo.defaultBranch,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to create repository.',
      });
    } finally {
      setCreatingRepo(false);
    }
  };

  const handleUseSelectedRepo = async () => {
    const found = repos.find((r) => r.fullName === selectedRepoKey);
    if (!found) {
      setFeedback({ kind: 'error', text: 'Select a GitHub repository first.' });
      return;
    }
    await activateAndMigrate({
      owner: found.owner,
      repo: found.name,
      branch: found.defaultBranch,
    });
  };

  const handleBackupNow = async () => {
    setBackupBusy(true);
    setFeedback(null);
    try {
      const result = await runSi26BackupNow();
      setLastBackup(getLastBackupAt());
      setNextBackup(getNextBackupAt());
      setFeedback({ kind: result.ok ? 'success' : 'error', text: result.message });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRefillDrafts = () => {
    resetDraftQueue();
    try {
      localStorage.removeItem('si26_draft_drive_seeded_v1');
    } catch {
      // ignore storage errors
    }
    setDraftStats(getDraftQueueStats());
    setFeedback({ kind: 'success', text: 'Draft queue refilled.' });
    void syncDraftsToDriveNow();
  };

  return (
    <div className="space-y-3">
      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            feedback.kind === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/50 dark:text-rose-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-950/50 dark:text-emerald-200'
          }`}
        >
          {feedback.kind === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* GitHub SI-26 Storage Card */}
      <div className="card-3d-surface space-y-3 rounded-2xl border border-slate-200/90 bg-white/95 p-4 dark:border-slate-700/80 dark:bg-slate-900/95">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              <FolderGit2 className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                GitHub Storage (SI-26)
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {activeRepo
                  ? `Active: ${activeRepo.owner}/${activeRepo.repo} · SI-26/{draft, app data, images, videos, backup}`
                  : auth.connected && auth.user
                    ? `Connected as @${auth.user.login} — choose or create a repository`
                    : 'Saves all data, media, drafts, PDFs, and 2-day backups in SI-26/'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {auth.connected ? (
              <button
                type="button"
                onClick={() => void handleDisconnectGithub()}
                className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnectGithub()}
                className="header-btn-3d inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {connecting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FolderGit2 className="h-3.5 w-3.5" />
                )}
                Connect GitHub
              </button>
            )}
          </div>
        </div>

        {!auth.connected && !auth.configured && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            Add <span className="font-mono font-bold">GITHUB_CLIENT_ID</span> and{' '}
            <span className="font-mono font-bold">GITHUB_CLIENT_SECRET</span> in Settings → Secrets,
            with callback URL <span className="font-mono">{window.location.origin}/auth/callback</span>.
          </div>
        )}

        {auth.connected && (
          <div className="grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-3 md:grid-cols-2 dark:border-slate-700/70">
            {/* Existing repo selector */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Use Existing Repository
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedRepoKey}
                  disabled={loadingRepos || migrating}
                  onChange={(e) => setSelectedRepoKey(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {repos.length === 0 && <option value="">No repositories found</option>}
                  {repos.map((r) => (
                    <option key={r.id} value={r.fullName}>
                      {r.fullName} {r.private ? '(Private)' : '(Public)'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedRepoKey || migrating}
                  onClick={() => void handleUseSelectedRepo()}
                  className="header-btn-3d inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {migrating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  Sync SI-26
                </button>
              </div>
            </div>

            {/* Quick create repo */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Or Create New Repository
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newRepoName}
                  disabled={creatingRepo || migrating}
                  onChange={(e) => setNewRepoName(e.target.value)}
                  placeholder="si-26-data"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <label className="flex shrink-0 cursor-pointer items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={newRepoPrivate}
                    onChange={(e) => setNewRepoPrivate(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Private
                </label>
                <button
                  type="button"
                  disabled={creatingRepo || migrating}
                  onClick={() => void handleCreateRepo()}
                  className="header-btn-3d inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {creatingRepo ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Create
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Backup & Draft Queue Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="card-3d-surface flex items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white/95 p-4 dark:border-slate-700/80 dark:bg-slate-900/95">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">Backup (2-Day Cycle)</p>
            <p className="mt-0.5 truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Last: {formatTimestamp(lastBackup)}
              {nextBackup ? ` · Next: ${formatTimestamp(nextBackup)}` : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={backupBusy}
            onClick={() => void handleBackupNow()}
            className="header-btn-3d inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
          >
            {backupBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <DatabaseBackup className="h-3.5 w-3.5" />
            )}
            Backup Now
          </button>
        </div>

        <div className="card-3d-surface flex items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white/95 p-4 dark:border-slate-700/80 dark:bg-slate-900/95">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">Draft Queue</p>
            <p className="mt-0.5 truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Photos: {draftStats.portraitsRemaining}/{draftStats.portraitsTotal} · Docs:{' '}
              {draftStats.docsRemaining}/{draftStats.docsTotal} · Forms:{' '}
              {draftStats.applicantsRemaining}/{draftStats.applicantsTotal}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefillDrafts}
            className="header-btn-3d inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refill
          </button>
        </div>
      </div>
    </div>
  );
}
