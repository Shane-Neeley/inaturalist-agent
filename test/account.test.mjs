import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { chmod, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { getAccountSession, runAccountCommand } from '../src/account.mjs';

const epoch = Date.parse('2026-01-02T12:00:00Z');
const exp = epoch / 1000 + 86_400;
const token = 'test.' + Buffer.from(JSON.stringify({ exp })).toString('base64url') + '.signature';
const site = 'https://www.inaturalist.org';
const api = 'https://api.inaturalist.org';
const account = { id: 42, login: 'frog_listener' };

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'inat-account-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const configDir = join(root, 'agent');
  const calls = [];
  let challenge, callback;
  return {
    configDir, clientId: 'test-public-client', port: 0, now: () => epoch, calls,
    async notify(link) {
      const auth = new URL(link);
      assert.equal(auth.origin + auth.pathname, site + '/oauth/authorize');
      assert.equal(auth.searchParams.get('response_type'), 'code');
      assert.equal(auth.searchParams.get('scope'), 'write');
      assert.equal(auth.searchParams.get('client_id'), 'test-public-client');
      assert.equal(auth.searchParams.get('code_challenge_method'), 'S256');
      challenge = auth.searchParams.get('code_challenge');
      callback = auth.searchParams.get('redirect_uri');
      const redirect = new URL(callback);
      assert.equal(redirect.hostname, '127.0.0.1');
      assert.equal(redirect.pathname, '/callback');
      redirect.searchParams.set('code', 'one-use-test-code');
      redirect.searchParams.set('state', 'wrong');
      assert.equal((await fetch(redirect)).status, 400);
      redirect.searchParams.set('state', auth.searchParams.get('state'));
      assert.equal((await fetch(redirect)).status, 200);
    },
    async fetchImpl(url, init) {
      const target = String(url);
      calls.push(target);
      assert.equal(init.redirect, 'error');
      if (target === site + '/oauth/token') {
        assert.equal(init.method, 'POST');
        assert.equal(init.body.get('grant_type'), 'authorization_code');
        assert.equal(init.body.get('redirect_uri'), callback);
        assert.equal(init.body.get('client_id'), 'test-public-client');
        assert.equal(init.body.get('code'), 'one-use-test-code');
        assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'), challenge);
        assert.equal(init.body.has('client_secret'), false);
        return Response.json({ access_token: 'discarded-oauth-credential' });
      }
      if (target === site + '/users/api_token') {
        assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer discarded-oauth-credential');
        return Response.json({ api_token: token });
      }
      assert.equal(new Headers(init.headers).get('Authorization'), token);
      assert.equal(new URL(target).origin, api);
      if (target === api + '/v1/users/me') {
        return Response.json({ results: [{ ...account, email: 'private@example.com' }] });
      }
      return Response.json({ received: true });
    }
  };
}

test('PKCE login, live identity verification, private storage, status and local logout', async t => {
  const opts = await fixture(t);
  assert.deepEqual(await runAccountCommand(['status'], opts), { authenticated: false });
  const value = await runAccountCommand(['login'], opts);
  assert.deepEqual(value, { authenticated: true, account, expires_at: new Date(exp * 1000).toISOString() });
  assert.deepEqual(opts.calls, [site + '/oauth/token', site + '/users/api_token', api + '/v1/users/me']);
  const path = join(opts.configDir, 'session.json');
  const saved = await readFile(path, 'utf8');
  assert.doesNotMatch(saved, /discarded-oauth-credential|private@example.com|one-use-test-code/);
  if (process.platform === 'win32') {
    assert.equal(saved.includes(token), false);
  } else {
    assert.equal((await stat(opts.configDir)).mode & 0o777, 0o700);
    assert.equal((await stat(path)).mode & 0o777, 0o600);
  }
  assert.deepEqual(await runAccountCommand(['status'], opts), value);
  const expired = { ...opts, now: () => epoch + 86_400_000 };
  assert.equal((await runAccountCommand(['status'], expired)).reason, 'expired');
  await assert.rejects(getAccountSession(expired), /expired/);
  assert.deepEqual(opts.calls.slice(3), [api + '/v1/users/me']);
  assert.deepEqual(await runAccountCommand(['logout'], opts), { authenticated: false });
  assert.deepEqual(await runAccountCommand(['status'], opts), { authenticated: false });
});

test('verified session sends credentials only to official versioned API paths, without following redirects or retrying', async t => {
  const opts = await fixture(t);
  await runAccountCommand(['login'], opts);
  const session = await getAccountSession(opts);
  assert.deepEqual(session.account, account);
  for (const path of ['https://other.example/v1/comments', '//other.example/v1/comments', '/v1/../oauth/token']) {
    await assert.rejects(session.request(path));
  }
  await assert.rejects(session.request('/v1/comments', { method: 'DELETE' }));
  assert.equal(opts.calls.length, 4);
  const response = await session.request('/v1/comments', { method: 'POST', body: '{}' });
  assert.equal(response.status, 200);
  assert.deepEqual(opts.calls.slice(4), [api + '/v1/comments']);
});

test('an already verified session stops writes after expiry, replacement or logout', async t => {
  const opts = await fixture(t);
  let time = epoch;
  opts.now = () => time;
  await runAccountCommand(['login'], opts);
  const session = await getAccountSession(opts);
  await session.assertCurrent();
  time += 2000;
  const replacement = token.replace(/signature$/, 'newsignature');
  await runAccountCommand(['login'], {
    ...opts,
    fetchImpl: async (url, init) => {
      if (String(url).endsWith('/users/api_token')) return Response.json({ api_token: replacement });
      if (String(url).endsWith('/users/me')) return Response.json({ results: [{ id: 43, login: 'another_observer' }] });
      return opts.fetchImpl(url, init);
    }
  });
  await assert.rejects(session.assertCurrent(), /session changed/);
  await assert.rejects(session.request('/v1/comments', { method: 'POST' }), /session changed/);
  await runAccountCommand(['logout'], opts);
  time += 2000;
  await assert.rejects(session.request('/v1/observation_sounds', { method: 'POST' }), /session changed/);
  await runAccountCommand(['login'], opts);
  const expiring = await getAccountSession(opts);
  time = exp * 1000;
  await assert.rejects(expiring.assertCurrent(), /expired/);
  await assert.rejects(expiring.request('/v1/comments', { method: 'POST' }), /expired/);
  assert.equal(opts.calls.some(url => url.endsWith('/comments') || url.endsWith('/observation_sounds')), false);
});

test('missing client ID and browser refusal leave the session signed out', async t => {
  const opts = await fixture(t);
  await assert.rejects(runAccountCommand(['login'], { ...opts, clientId: '' }), /INAT_CLIENT_ID/);
  async function deny(link) {
    const auth = new URL(link);
    const redirect = new URL(auth.searchParams.get('redirect_uri'));
    redirect.search = new URLSearchParams({ state: auth.searchParams.get('state'), error: 'access_denied' });
    assert.equal((await fetch(redirect)).status, 400);
  }
  await assert.rejects(runAccountCommand(['login'], { ...opts, notify: deny }), /declined/);
  assert.deepEqual(opts.calls, []);
  assert.equal((await runAccountCommand(['status'], opts)).authenticated, false);
});

test('bad replacement credentials do not erase a working session or leak response text', async t => {
  const opts = await fixture(t);
  await runAccountCommand(['login'], opts);
  const rejected = async (url, init) => {
    if (String(url).endsWith('/users/me')) return new Response('private server output', { status: 401 });
    return opts.fetchImpl(url, init);
  };
  await assert.rejects(runAccountCommand(['login'], { ...opts, fetchImpl: rejected }), error => {
    assert.match(error.message, /401/);
    assert.doesNotMatch(error.message, /private server output|signature/);
    return true;
  });
  assert.equal((await runAccountCommand(['status'], opts)).authenticated, true);
  if (process.platform !== 'win32') {
    await chmod(join(opts.configDir, 'session.json'), 0o644);
    await assert.rejects(getAccountSession(opts), /private iNaturalist session/);
  }
});
