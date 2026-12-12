import { spawnSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const SITE = 'https://www.inaturalist.org';
const API = 'https://api.inaturalist.org';
const USER_AGENT = 'inaturalist-agent (+https://github.com/Shane-Neeley/inaturalist-agent)';
const PORT = 43827;
const SIGN_IN = 'Run inat-agent account login.';
const SESSION_FILE = 'session.json';

function sessionDirectory() {
  const custom = process.platform === 'win32' ? process.env.LOCALAPPDATA : process.env.XDG_CONFIG_HOME;
  return join(custom && isAbsolute(custom) ? custom : join(homedir(), '.config'), 'inaturalist-agent');
}

function verifyPrivate(stat, directory) {
  const properType = directory ? stat.isDirectory() : stat.isFile();
  if (!properType || (process.platform !== 'win32' && ((stat.mode & 0o077) !== 0 || stat.uid !== process.getuid()))) {
    throw new Error('Use an owner-only iNaturalist Agent session directory and file.');
  }
}

// On Windows, file modes do not provide POSIX access control. Seal the token to the local user.
function windowsProtection(value, operation) {
  if (process.platform !== 'win32') return value;
  const script = `$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$data = [Console]::In.ReadToEnd()
$bytes = [Convert]::FromBase64String($data)
$result = [Security.Cryptography.ProtectedData]::${operation}($bytes, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
[Console]::Write([Convert]::ToBase64String($result))`;
  const protect = operation === 'Protect';
  const input = protect ? Buffer.from(value).toString('base64') : value;
  const shell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const result = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-Command', script], {
    input, encoding: 'utf8', windowsHide: true, timeout: 15_000, maxBuffer: 32_768
  });
  if (result.status !== 0) throw new Error('Windows could not access the current user’s protected iNaturalist session.');
  return protect ? result.stdout : Buffer.from(result.stdout, 'base64').toString('utf8');
}

async function saveToken(dir, jwt) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  verifyPrivate(await lstat(dir), true);
  const temporary = join(dir, `.session-${randomUUID()}`);
  try {
    await writeFile(temporary, JSON.stringify({ version: 1, credential: windowsProtection(jwt, 'Protect') }), {
      flag: 'wx', mode: 0o600
    });
    await rename(temporary, join(dir, SESSION_FILE));
  } finally {
    await rm(temporary, { force: true });
  }
}

async function loadToken(dir) {
  let handle;
  try {
    verifyPrivate(await lstat(dir), true);
    const file = join(dir, SESSION_FILE);
    verifyPrivate(await lstat(file), false);
    handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    const stat = await handle.stat();
    verifyPrivate(stat, false);
    if (stat.size > 32_768) throw new Error('Invalid iNaturalist session file.');
    const saved = JSON.parse(await handle.readFile('utf8'));
    if (saved?.version !== 1 || typeof saved.credential !== 'string') throw new Error();
    return windowsProtection(saved.credential, 'Unprotect');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error(`Cannot read the private iNaturalist session. ${SIGN_IN}`);
  } finally {
    await handle?.close();
  }
}

function expiration(jwt) {
  try {
    if (typeof jwt !== 'string' || jwt.length > 16_384 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(jwt)) throw new Error();
    const { exp } = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());
    if (!Number.isSafeInteger(exp)) throw new Error();
    return new Date(exp * 1000).toISOString();
  } catch {
    throw new Error(`Invalid iNaturalist API token. ${SIGN_IN}`);
  }
}

async function jsonFrom(response, step) {
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`${step} failed (HTTP ${response.status}).`);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`${step} returned unreadable JSON.`);
  }
}

async function verifySession(jwt, { fetchImpl = fetch, now = Date.now, configDir = sessionDirectory() } = {}) {
  const expires_at = expiration(jwt);
  function checkExpiration() {
    if (Date.parse(expires_at) <= now()) throw new Error(`The iNaturalist session expired. ${SIGN_IN}`);
  }
  checkExpiration();
  async function assertCurrent() {
    if (await loadToken(configDir) !== jwt) {
      throw new Error('The iNaturalist session changed. Check account status and review the draft again.');
    }
    checkExpiration();
  }
  let nextStart = 0;
  async function request(path, { method = 'GET', headers, body } = {}) {
    if (typeof path !== 'string' || !/^\/v[12]\//.test(path) || !['POST', 'GET'].includes(method)) {
      throw new Error('Expected an iNaturalist API path and a GET or POST method.');
    }
    const url = new URL(path, API);
    if (url.origin !== API || !/^\/v[12]\//.test(url.pathname)) throw new Error('Invalid iNaturalist API path.');
    const start = Math.max(now(), nextStart);
    nextStart = start + 1100;
    if (start > now()) await delay(start - now());
    // Sign-out can happen during pacing or between creation and attachment.
    if (method === 'POST') await assertCurrent();
    const authorized = new Headers(headers);
    authorized.set('Authorization', jwt);
    authorized.set('Accept', 'application/json');
    authorized.set('User-Agent', USER_AGENT);
    return fetchImpl(url, { method, body, headers: authorized, redirect: 'error', signal: AbortSignal.timeout(60_000) });
  }
  const result = await jsonFrom(await request('/v1/users/me'), 'iNaturalist identity verification');
  const user = result?.results?.[0];
  if (!Number.isSafeInteger(user?.id) || user.id <= 0 || typeof user.login !== 'string' || !user.login) {
    throw new Error('iNaturalist did not return an account identity.');
  }
  return { account: { id: user.id, login: user.login }, expires_at, request, assertCurrent };
}

export async function getAccountSession(options = {}) {
  const jwt = await loadToken(options.configDir ?? sessionDirectory());
  if (!jwt) throw new Error(`No local iNaturalist session. ${SIGN_IN}`);
  return verifySession(jwt, options);
}

// PKCE binds a one-time browser code to this process. Only the loopback listener receives the code.
function authorize(clientId, verifier, { port = PORT, notify = url => console.error('Open in your browser to sign in:\n' + url) } = {}) {
  const state = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return new Promise((resolve, reject) => {
    let redirect;
    let timer;
    const server = createServer((req, res) => {
      const reply = (status, message) => {
        res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
        res.end(message);
      };
      if (req.method !== 'GET' || req.headers.host !== redirect.host) return reply(400, 'Invalid callback.');
      if (!URL.canParse(req.url, redirect)) return reply(400, 'Invalid callback.');
      const url = new URL(req.url, redirect);
      if (url.origin !== redirect.origin || url.pathname !== redirect.pathname) return reply(404, 'Unknown callback.');
      if (url.searchParams.get('state') !== state) return reply(400, 'Invalid sign-in state.');
      const code = url.searchParams.get('code');
      if (!code || url.searchParams.has('error')) {
        reply(400, 'Sign-in was declined. Return to your terminal.');
        finish(new Error('iNaturalist authorization was declined.'));
        return;
      }
      reply(200, 'Authorization received. Return to your terminal to verify the account.');
      finish(null, { code, redirectUri: redirect.href });
    });
    function finish(error, result) {
      clearTimeout(timer);
      server.close();
      if (error) reject(error); else resolve(result);
    }
    server.once('error', () => finish(new Error('Could not start the iNaturalist login callback on localhost.')));
    server.listen(port, '127.0.0.1', () => {
      redirect = new URL(`http://127.0.0.1:${server.address().port}/callback`);
      const url = new URL('/oauth/authorize', SITE);
      url.search = new URLSearchParams({
        client_id: clientId, redirect_uri: redirect.href, response_type: 'code', scope: 'write',
        state, code_challenge: challenge, code_challenge_method: 'S256'
      });
      timer = setTimeout(() => finish(new Error('iNaturalist sign-in expired. Run account login again.')), 300_000);
      Promise.resolve().then(() => notify(url.href)).catch(error => finish(error));
    });
  });
}

async function login(options, dir) {
  const clientId = options.clientId ?? process.env.INAT_CLIENT_ID;
  if (!clientId?.trim()) throw new Error('Set INAT_CLIENT_ID to the public ID of your approved iNaturalist OAuth application. See docs/contributing-observations.md.');
  const verifier = randomBytes(48).toString('base64url');
  const { code, redirectUri } = await authorize(clientId, verifier, options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const common = { redirect: 'error', headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } };
  const token = await jsonFrom(await fetchImpl(`${SITE}/oauth/token`, {
    ...common, method: 'POST', signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: clientId, redirect_uri: redirectUri, code_verifier: verifier })
  }), 'iNaturalist OAuth exchange');
  if (typeof token?.access_token !== 'string' || !token.access_token) throw new Error('iNaturalist did not return an OAuth token.');
  const data = await jsonFrom(await fetchImpl(`${SITE}/users/api_token`, {
    ...common, headers: { ...common.headers, Authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(15_000)
  }), 'iNaturalist API token exchange');
  const { account, expires_at } = await verifySession(data.api_token, options);
  await saveToken(dir, data.api_token);
  return { authenticated: true, account, expires_at };
}

export async function runAccountCommand(args, options = {}) {
  if (args.length !== 1 || !['login', 'status', 'logout'].includes(args[0])) throw new Error('Usage: inat-agent account login|status|logout');
  const dir = options.configDir ?? sessionDirectory();
  if (args[0] === 'login') return login(options, dir);
  if (args[0] === 'logout') {
    try {
      verifyPrivate(await lstat(dir), true);
      await rm(join(dir, SESSION_FILE), { force: true });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    return { authenticated: false };
  }
  const jwt = await loadToken(dir);
  if (!jwt) return { authenticated: false };
  const expires_at = expiration(jwt);
  if (Date.parse(expires_at) <= (options.now ?? Date.now)()) return { authenticated: false, reason: 'expired', expires_at };
  const { account } = await verifySession(jwt, options);
  return { authenticated: true, account, expires_at };
}
