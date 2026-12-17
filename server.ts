import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  getRedirectUri,
  getSessionToken,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from './server/oauthHelpers.ts';
import {
  AiServiceError,
  generateProjectWithAI,
  refineProjectWithAI,
  type ProjectFramework,
  type ThinkingLevelOption,
} from './server/geminiService.ts';
import {
  GitHubApiError,
  createGitHubRepo,
  fetchGitHubUser,
  listGitHubRepos,
  listRepoCommits,
  pushFilesToGitHubRepo,
} from './server/githubService.ts';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_SCOPE = 'repo read:user';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));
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

// Serve bundled public/vendor ESM runtime with permissive CORS for sandboxed srcDoc iframes.
app.use('/vendor', (_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  next();
});
app.use('/vendor', express.static(path.resolve('public/vendor')));

app.get('/api/health', (_req, res) => {
  const geminiKey = process.env['GEMINI_API_KEY'];
  const ghId = process.env['GITHUB_CLIENT_ID'];
  const ghSecret = process.env['GITHUB_CLIENT_SECRET'];
  res.json({
    ok: true,
    aiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    githubOAuthConfigured: Boolean(ghId && ghSecret),
  });
});

// --- AI Project Generation Routes ---

app.post('/api/ai/generate', async (req, res) => {
  const body = req.body as {
    prompt?: unknown;
    framework?: unknown;
    thinkingLevel?: unknown;
  };

  if (typeof body.prompt !== 'string' || body.prompt.trim().length < 5) {
    res.status(400).json({ error: 'Please provide a project description of at least 5 characters.' });
    return;
  }

  const framework: ProjectFramework =
    body.framework === 'react' || body.framework === 'game' ? body.framework : 'html';
  const thinkingLevel: ThinkingLevelOption =
    body.thinkingLevel === 'low' || body.thinkingLevel === 'high' ? body.thinkingLevel : 'medium';

  try {
    const project = await generateProjectWithAI({
      prompt: body.prompt.trim(),
      framework,
      thinkingLevel,
    });
    res.json({ project });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unexpected AI generation error.' });
  }
});

app.post('/api/ai/refine', async (req, res) => {
  const body = req.body as {
    instruction?: unknown;
    framework?: unknown;
    files?: unknown;
  };

  if (typeof body.instruction !== 'string' || body.instruction.trim().length < 3) {
    res.status(400).json({ error: 'Please provide a change instruction.' });
    return;
  }
  if (!body.files || typeof body.files !== 'object' || Array.isArray(body.files)) {
    res.status(400).json({ error: 'Valid project files object is required.' });
    return;
  }

  const sanitizedFiles: Record<string, string> = {};
  for (const [k, v] of Object.entries(body.files as Record<string, unknown>)) {
    if (typeof v === 'string') {
      sanitizedFiles[k] = v;
    }
  }

  const framework: ProjectFramework =
    body.framework === 'react' || body.framework === 'game' ? body.framework : 'html';

  try {
    const project = await refineProjectWithAI({
      instruction: body.instruction.trim(),
      framework,
      files: sanitizedFiles,
    });
    res.json({ project });
  } catch (err) {
    if (err instanceof AiServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unexpected AI refinement error.' });
  }
});

// --- GitHub OAuth 2.0 Routes ---

app.get('/api/auth/url', (_req, res) => {
  const clientId = process.env['GITHUB_CLIENT_ID'];
  const clientSecret = process.env['GITHUB_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    res.status(500).json({
      error: 'GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET must be configured in Settings > Secrets.',
    });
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

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid or expired OAuth state'));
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

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(sessionId, tokenData.access_token);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('GitHub OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'GitHub token exchange failed'));
  }
});

app.get('/api/auth/status', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.json({ connected: false, user: null });
    return;
  }

  try {
    const user = await fetchGitHubUser(token);
    res.json({ connected: true, user });
  } catch {
    deleteSessionToken(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ connected: false, user: null });
  }
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionToken(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// --- GitHub Repository & Commit Routes ---

function requireGitHubToken(req: express.Request, res: express.Response): string | null {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const token = getSessionToken(sid);
  if (!token) {
    res.status(401).json({ error: 'GitHub account is not connected.' });
    return null;
  }
  return token;
}

app.get('/api/github/repos', async (req, res) => {
  const token = requireGitHubToken(req, res);
  if (!token) return;

  try {
    const repos = await listGitHubRepos(token);
    res.json({ repos });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to load GitHub repositories.' });
  }
});

app.post('/api/github/repos', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const token = requireGitHubToken(req, res);
  if (!token) return;

  const body = req.body as {
    name?: unknown;
    description?: unknown;
    isPrivate?: unknown;
  };

  if (typeof body.name !== 'string') {
    res.status(400).json({ error: 'Repository name is required.' });
    return;
  }

  try {
    const repo = await createGitHubRepo(token, {
      name: body.name,
      description: typeof body.description === 'string' ? body.description : '',
      isPrivate: Boolean(body.isPrivate),
    });
    res.status(201).json({ repo });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to create repository.' });
  }
});

app.get('/api/github/repos/:owner/:repo/commits', async (req, res) => {
  const token = requireGitHubToken(req, res);
  if (!token) return;

  const owner = req.params['owner'] || '';
  const repo = req.params['repo'] || '';
  const branch = typeof req.query['branch'] === 'string' ? req.query['branch'] : undefined;

  try {
    const commits = await listRepoCommits(token, owner, repo, branch);
    res.json({ commits });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to load commit history.' });
  }
});

app.post('/api/github/repos/:owner/:repo/push', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const token = requireGitHubToken(req, res);
  if (!token) return;

  const owner = req.params['owner'] || '';
  const repo = req.params['repo'] || '';
  const body = req.body as {
    branch?: unknown;
    message?: unknown;
    files?: unknown;
  };

  if (typeof body.message !== 'string' || !body.message.trim()) {
    res.status(400).json({ error: 'Commit message is required.' });
    return;
  }
  if (!body.files || typeof body.files !== 'object' || Array.isArray(body.files)) {
    res.status(400).json({ error: 'Project files map is required.' });
    return;
  }

  const sanitizedFiles: Record<string, string> = {};
  for (const [k, v] of Object.entries(body.files as Record<string, unknown>)) {
    if (typeof v === 'string') {
      sanitizedFiles[k] = v;
    }
  }

  try {
    const result = await pushFilesToGitHubRepo(token, {
      owner,
      repo,
      branch: typeof body.branch === 'string' ? body.branch : 'main',
      message: body.message,
      files: sanitizedFiles,
    });
    res.json({ result });
  } catch (err) {
    if (err instanceof GitHubApiError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Failed to push files to GitHub.' });
  }
});

async function startServer(): Promise<void> {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`OpenForge AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
