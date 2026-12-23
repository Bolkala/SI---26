import type {
  Si26FolderName,
  TableName,
  UploadFilePayload,
  UploadFileResult,
} from '../types';

export interface GithubRepoConfig {
  owner: string;
  repo: string;
  branch: string;
}

export interface GithubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  private: boolean;
  defaultBranch: string;
  htmlUrl: string;
}

export interface GithubUser {
  login: string;
  name: string;
  avatarUrl: string;
}

export interface GithubAuthStatus {
  connected: boolean;
  configured: boolean;
  user: GithubUser | null;
}

const GITHUB_REPO_KEY = 'si26_github_repo_v1';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function getGithubRepoConfig(): GithubRepoConfig | null {
  try {
    const raw = localStorage.getItem(GITHUB_REPO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GithubRepoConfig>;
    if (!parsed.owner?.trim() || !parsed.repo?.trim()) return null;
    return {
      owner: parsed.owner.trim(),
      repo: parsed.repo.trim(),
      branch: parsed.branch?.trim() || 'main',
    };
  } catch {
    return null;
  }
}

export function setGithubRepoConfig(cfg: GithubRepoConfig): void {
  try {
    localStorage.setItem(
      GITHUB_REPO_KEY,
      JSON.stringify({
        owner: cfg.owner.trim(),
        repo: cfg.repo.trim(),
        branch: cfg.branch.trim() || 'main',
      }),
    );
  } catch {
    // ignore storage errors
  }
}

export function clearGithubRepoConfig(): void {
  try {
    localStorage.removeItem(GITHUB_REPO_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isGithubStorageActive(): boolean {
  return Boolean(getGithubRepoConfig());
}

export function isGithubRawUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/api/github/raw')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.pathname === '/api/github/raw';
  } catch {
    return false;
  }
}

function repoQueryString(cfg: GithubRepoConfig): string {
  return new URLSearchParams({
    owner: cfg.owner,
    repo: cfg.repo,
    branch: cfg.branch,
  }).toString();
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    credentials: 'include',
    ...init,
  });
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    throw new Error(data?.error || `Request failed (${resp.status})`);
  }
  return data;
}

export async function getGithubAuthStatus(): Promise<GithubAuthStatus> {
  try {
    return await fetchJson<GithubAuthStatus>('/api/auth/status');
  } catch {
    return { connected: false, configured: false, user: null };
  }
}

export async function getGithubAuthUrl(): Promise<string> {
  const data = await fetchJson<{ url: string }>('/api/auth/url');
  if (!data.url) throw new Error('Missing GitHub authorization URL.');
  return data.url;
}

export async function logoutGithub(): Promise<void> {
  await fetchJson('/api/auth/logout', { method: 'POST' });
}

export async function fetchGithubRepos(): Promise<GithubRepoSummary[]> {
  const data = await fetchJson<{ repos: GithubRepoSummary[] }>('/api/github/repos');
  return Array.isArray(data.repos) ? data.repos : [];
}

export async function createGithubRepoApi(
  name: string,
  isPrivate = true,
): Promise<GithubRepoSummary> {
  const data = await fetchJson<{ repo: GithubRepoSummary }>('/api/github/repos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, isPrivate }),
  });
  return data.repo;
}

function requireRepo(): GithubRepoConfig {
  const cfg = getGithubRepoConfig();
  if (!cfg) {
    throw new Error('Select a GitHub repository in Admin Panel first.');
  }
  return cfg;
}

export async function githubFetchAllTables(): Promise<Record<string, unknown>> {
  const cfg = requireRepo();
  return fetchJson<Record<string, unknown>>(`/api/github/load-all?${repoQueryString(cfg)}`);
}

export async function githubSyncTable(
  table: TableName,
  rows: string[][],
): Promise<Record<string, unknown>> {
  const cfg = requireRepo();
  return fetchJson<Record<string, unknown>>('/api/github/sync-table', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoConfig: cfg, table, rows }),
  });
}

export async function githubUploadFile(
  payload: UploadFilePayload,
): Promise<UploadFileResult> {
  const cfg = requireRepo();
  const data = await fetchJson<{
    url: string;
    fileId?: string;
    fileName?: string;
    folder?: Si26FolderName;
    htmlUrl?: string;
  }>('/api/github/upload-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repoConfig: cfg,
      base64: payload.base64,
      mimeType: payload.mimeType,
      fileName: payload.fileName,
      folder: payload.folder ?? 'images',
    }),
  });
  return {
    url: data.url,
    fileId: data.fileId,
    fileName: data.fileName ?? payload.fileName,
    folder: payload.folder,
    raw: data,
  };
}

export async function githubDeleteFile(params: {
  fileUrl?: string;
  fileId?: string;
  fileName?: string;
  folder?: Si26FolderName;
}): Promise<boolean> {
  const cfg = getGithubRepoConfig();
  if (!cfg) return false;
  try {
    const res = await fetchJson<{ deleted?: boolean }>('/api/github/delete-file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repoConfig: cfg,
        fileId: params.fileId ?? '',
        fileUrl: params.fileUrl ?? '',
        fileName: params.fileName ?? '',
        folder: params.folder ?? '',
      }),
    });
    return Boolean(res.deleted);
  } catch {
    return false;
  }
}

export async function githubDeleteDraft(fileName: string): Promise<void> {
  const cfg = getGithubRepoConfig();
  if (!cfg || !fileName.trim()) return;
  try {
    await fetchJson('/api/github/delete-draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repoConfig: cfg, fileName: fileName.trim() }),
    });
  } catch {
    // Non-blocking best-effort delete in SI-26/draft
  }
}

export async function githubInitFolders(): Promise<Record<string, unknown>> {
  const cfg = requireRepo();
  return fetchJson<Record<string, unknown>>('/api/github/init-folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoConfig: cfg }),
  });
}

export async function githubMigrateAll(): Promise<Record<string, unknown>> {
  const cfg = requireRepo();
  return fetchJson<Record<string, unknown>>('/api/github/migrate-all', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoConfig: cfg }),
  });
}

export async function githubSaveAppData(
  fileName: string,
  data: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const cfg = requireRepo();
  return fetchJson<Record<string, unknown>>('/api/github/save-app-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoConfig: cfg, fileName, data }),
  });
}

export async function githubBackupAll(
  fileName: string,
  snapshot: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const cfg = requireRepo();
  return fetchJson<Record<string, unknown>>('/api/github/backup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoConfig: cfg, fileName, snapshot }),
  });
}
