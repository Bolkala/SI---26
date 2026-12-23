import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  SI26_ROOT_FOLDER,
  buildRawProxyUrl,
  buildSi26Path,
  createGithubRepo,
  deleteGithubFile,
  ensureGithubSi26Folders,
  extractSi26PathFromUrl,
  fetchGithubUser,
  getGithubFileRawBuffer,
  getGithubJson,
  listGithubRepos,
  putGithubFile,
  putGithubJson,
  sanitizeFileName,
  validateExistingSi26Path,
  validateRepoConfig,
  type GithubRepoConfig,
} from './server/githubService.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSession,
} from './server/oauthHelpers.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
// Minimum scope to create/read/write/delete SI-26 files in public or private repos.
const GITHUB_SCOPE = 'repo';

const TABLE_NAMES = ['Records', 'Staff', 'Institution', 'WorkNumbers'] as const;
type TableName = (typeof TABLE_NAMES)[number];

const app = express();
// Required behind Nginx TLS termination so Secure SameSite=None cookies are emitted.
app.set('trust proxy', 1);
app.use(express.json({ limit: '35mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function requireGithubSession(req: Request, res: Response, next: NextFunction): void {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  if (!session) {
    res.status(401).json({ error: 'GitHub is not connected. Please connect GitHub first.' });
    return;
  }
  (req as Request & { githubToken: string }).githubToken = session.accessToken;
  next();
}

function requireSameOriginMutation(req: Request, res: Response, next: NextFunction): void {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  next();
}

function readRepoConfigFromReq(req: Request): GithubRepoConfig {
  const source = req.method === 'GET' ? req.query : (req.body as Record<string, unknown> | undefined) ?? {};
  const repoObj =
    typeof (source as Record<string, unknown>)['repoConfig'] === 'object' &&
    (source as Record<string, unknown>)['repoConfig'] !== null
      ? ((source as Record<string, unknown>)['repoConfig'] as Record<string, unknown>)
      : (source as Record<string, unknown>);
  return validateRepoConfig({
    owner: repoObj['owner'],
    repo: repoObj['repo'],
    branch: repoObj['branch'],
  });
}

function isValidTableName(raw: unknown): raw is TableName {
  return typeof raw === 'string' && (TABLE_NAMES as readonly string[]).includes(raw);
}

// 1. Return GitHub OAuth authorization URL with browser-bound CSRF state nonce cookie
app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['GITHUB_CLIENT_ID'];
  if (!clientId) {
    res.status(500).json({ error: 'GITHUB_CLIENT_ID is not configured in Settings > Secrets.' });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: GITHUB_SCOPE,
    state,
  });
  res.json({ url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}` });
});

// 2. Callback handler (registered with and without trailing slash)
app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res.status(400).type('html').send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  try {
    const tokenResp = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env['GITHUB_CLIENT_ID'] || '',
        client_secret: process.env['GITHUB_CLIENT_SECRET'] || '',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    let user = null;
    try {
      user = await fetchGithubUser(tokenData.access_token);
    } catch {
      user = null;
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSession(sessionId, tokenData.access_token, user);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('GitHub OAuth callback error:', err);
    // Avoid 502/503/504 (intercepted by AI Studio Nginx warmup.html)
    res.status(500).type('html').send(renderOAuthCallbackHtml(false, 'Token exchange failed'));
  }
});

app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  res.json({
    connected: Boolean(session),
    configured: Boolean(process.env['GITHUB_CLIENT_ID'] && process.env['GITHUB_CLIENT_SECRET']),
    user: session?.user ?? null,
  });
});

app.post('/api/auth/logout', requireSameOriginMutation, (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// --- Protected GitHub SI-26 Storage Routes ---

app.get('/api/github/repos', requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const repos = await listGithubRepos(token);
    res.json({ repos });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to list repos' });
  }
});

app.post('/api/github/repos', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const body = (req.body as Record<string, unknown>) ?? {};
    const name = typeof body['name'] === 'string' ? body['name'] : '';
    const isPrivate = typeof body['isPrivate'] === 'boolean' ? body['isPrivate'] : true;
    const repo = await createGithubRepo(token, name, isPrivate);
    const cfg: GithubRepoConfig = {
      owner: repo.owner,
      repo: repo.name,
      branch: repo.defaultBranch,
    };
    // Immediately initialize SI-26 folder tree in the new repo
    await ensureGithubSi26Folders(token, cfg);
    res.json({ repo });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create repo' });
  }
});

app.get('/api/github/raw', requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const rawPath = typeof req.query['path'] === 'string' ? req.query['path'] : '';
    const file = await getGithubFileRawBuffer(token, cfg, rawPath);
    if (!file) {
      res.status(404).json({ error: 'File not found in SI-26.' });
      return;
    }
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.send(file.buffer);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to read file' });
  }
});

app.get('/api/github/load-all', requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const [Records, Staff, Institution, WorkNumbers] = await Promise.all([
      getGithubJson<unknown[]>(token, cfg, buildSi26Path('app data', 'tables', 'Records.json')),
      getGithubJson<unknown[]>(token, cfg, buildSi26Path('app data', 'tables', 'Staff.json')),
      getGithubJson<unknown[]>(token, cfg, buildSi26Path('app data', 'tables', 'Institution.json')),
      getGithubJson<unknown[]>(token, cfg, buildSi26Path('app data', 'tables', 'WorkNumbers.json')),
    ]);
    res.json({
      Records: Array.isArray(Records) ? Records : [],
      Staff: Array.isArray(Staff) ? Staff : [],
      Institution: Array.isArray(Institution) ? Institution : [],
      WorkNumbers: Array.isArray(WorkNumbers) ? WorkNumbers : [],
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to load SI-26 tables' });
  }
});

app.post('/api/github/sync-table', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const body = (req.body as Record<string, unknown>) ?? {};
    if (!isValidTableName(body['table'])) {
      res.status(400).json({ error: 'Invalid table name.' });
      return;
    }
    const rows = Array.isArray(body['rows']) ? body['rows'] : [];
    const targetPath = buildSi26Path('app data', 'tables', `${body['table']}.json`);
    const result = await putGithubJson(
      token,
      cfg,
      targetPath,
      rows,
      `chore(SI-26): sync ${body['table']} table`,
    );
    res.json({ status: 'ok', path: result.path, htmlUrl: result.htmlUrl });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to sync table' });
  }
});

app.post('/api/github/upload-file', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const body = (req.body as Record<string, unknown>) ?? {};
    const folder = typeof body['folder'] === 'string' ? body['folder'] : 'images';
    const rawFileName = typeof body['fileName'] === 'string' ? body['fileName'] : 'file.bin';
    const base64 = typeof body['base64'] === 'string' ? body['base64'] : '';
    if (!base64) {
      res.status(400).json({ error: 'Missing file content.' });
      return;
    }
    const fileName = sanitizeFileName(rawFileName, 'file.bin');
    const targetPath = buildSi26Path(folder, fileName);
    const saved = await putGithubFile(
      token,
      cfg,
      targetPath,
      base64,
      `feat(SI-26): save ${folder}/${fileName}`,
    );
    res.json({
      status: 'ok',
      url: buildRawProxyUrl(cfg, saved.path),
      htmlUrl: saved.htmlUrl,
      fileId: saved.path,
      fileName,
      folder,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to upload file' });
  }
});

app.post('/api/github/delete-file', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const body = (req.body as Record<string, unknown>) ?? {};
    const fileId = typeof body['fileId'] === 'string' ? body['fileId'].trim() : '';
    const fileUrl = typeof body['fileUrl'] === 'string' ? body['fileUrl'].trim() : '';
    const fileName = typeof body['fileName'] === 'string' ? body['fileName'].trim() : '';
    const folder = typeof body['folder'] === 'string' ? body['folder'].trim() : '';

    let targetPath: string | null = null;
    if (fileId && fileId.startsWith(`${SI26_ROOT_FOLDER}/`)) {
      targetPath = validateExistingSi26Path(fileId);
    } else if (fileUrl) {
      targetPath = extractSi26PathFromUrl(fileUrl);
    }
    if (!targetPath && folder && fileName) {
      targetPath = buildSi26Path(folder, sanitizeFileName(fileName, 'item'));
    }
    if (!targetPath) {
      res.json({ status: 'ok', deleted: false });
      return;
    }
    const deleted = await deleteGithubFile(
      token,
      cfg,
      targetPath,
      `chore(SI-26): delete ${targetPath}`,
    );
    res.json({ status: 'ok', deleted, path: targetPath });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete file' });
  }
});

app.post('/api/github/delete-draft', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const body = (req.body as Record<string, unknown>) ?? {};
    const fileName = typeof body['fileName'] === 'string' ? body['fileName'].trim() : '';
    if (!fileName) {
      res.json({ status: 'ok', deleted: false });
      return;
    }
    const targetPath = buildSi26Path('draft', sanitizeFileName(fileName, 'draft_item'));
    const deleted = await deleteGithubFile(
      token,
      cfg,
      targetPath,
      `chore(SI-26): consume draft ${fileName}`,
    );
    res.json({ status: 'ok', deleted, path: targetPath });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to remove draft' });
  }
});

app.post('/api/github/init-folders', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const result = await ensureGithubSi26Folders(token, cfg);
    res.json({ status: 'ok', ...result });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create SI-26 folders' });
  }
});

app.post('/api/github/migrate-all', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const result = await ensureGithubSi26Folders(token, cfg);
    res.json({ status: 'ok', migrated: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to migrate to SI-26' });
  }
});

app.post('/api/github/save-app-data', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const body = (req.body as Record<string, unknown>) ?? {};
    const fileName = sanitizeFileName(
      typeof body['fileName'] === 'string' ? body['fileName'] : 'app_data_latest.json',
      'app_data_latest.json',
    );
    const data = body['data'] ?? {};
    const targetPath = buildSi26Path('app data', fileName);
    const saved = await putGithubJson(
      token,
      cfg,
      targetPath,
      data,
      `chore(SI-26): update app data ${fileName}`,
    );
    res.json({ status: 'ok', path: saved.path, htmlUrl: saved.htmlUrl });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save app data' });
  }
});

app.post('/api/github/backup', requireSameOriginMutation, requireGithubSession, async (req, res) => {
  try {
    const token = (req as Request & { githubToken: string }).githubToken;
    const cfg = readRepoConfigFromReq(req);
    const body = (req.body as Record<string, unknown>) ?? {};
    const fileName = sanitizeFileName(
      typeof body['fileName'] === 'string' ? body['fileName'] : `SI-26_backup_${Date.now()}.json`,
      'SI-26_backup.json',
    );
    const snapshot = body['snapshot'] ?? {};
    const targetPath = buildSi26Path('backup', fileName);
    const saved = await putGithubJson(
      token,
      cfg,
      targetPath,
      snapshot,
      `backup(SI-26): 2-day backup ${fileName}`,
    );
    res.json({ status: 'ok', path: saved.path, htmlUrl: saved.htmlUrl });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create backup' });
  }
});

// Mount Vite middleware in dev (or serve dist/ + SPA fallback in production) on 0.0.0.0:3000
async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
