import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough, Writable } from 'node:stream';
import test from 'node:test';
import { prepareContribution } from '../src/contribution-input.mjs';
import { publishDraft, runContributionCommand } from '../src/contributions.mjs';

const user = { id: 17, login: 'observer' };
const activeSession = { account: user, async assertCurrent() {} };
const comment = { observation_id: 987, body: 'Did the call repeat?\nTwo notes?' };
const draft = (...args) => runContributionCommand('draft', args);
const posted = object => Response.json(object, { status: 201 });
const create = (kind, input) => draft(kind, JSON.stringify(input));

async function workspace(t) {
  const dir = await mkdtemp(join(tmpdir(), 'inat-contrib-'));
  const previous = process.env.XDG_STATE_HOME;
  process.env.XDG_STATE_HOME = dir;
  t.after(async () => {
    if (previous === undefined) delete process.env.XDG_STATE_HOME;
    else process.env.XDG_STATE_HOME = previous;
    await rm(dir, { recursive: true, force: true });
  });
  return dir;
}
function terminal(decide = (_, phrase) => phrase) {
  const input = new PassThrough();
  let transcript = '';
  const output = new Writable({ write(chunk, _, next) {
    const text = chunk.toString();
    transcript += text;
    const match = /To publish this item, type (publish [0-9a-f]{8})/.exec(text);
    if (match) setImmediate(async () => {
      try { input.write(await decide(transcript, match[1]) + '\n'); }
      catch (error) { input.destroy(error); }
    });
    next();
  } });
  input.isTTY = output.isTTY = true;
  return { input, output, text: () => transcript };
}

test('portable draft validation is pure and account writes require a terminal', async () => {
  const fields = { media: '/missing/file.jpg', observed_on: '2024-02-29' };
  assert.equal(prepareContribution('observation', fields).geoprivacy, 'private');
  assert.throws(() => prepareContribution('observation', { ...fields, latitude: 29 }), /latitude and longitude/);
  assert.throws(() => prepareContribution('observation', { ...fields, observed_on: '2024-02-30' }), /real/);
  assert.throws(() => prepareContribution('observation', { ...fields, captive: 'false' }), /captive/);
  assert.throws(() => prepareContribution('comment', { ...comment, parent_type: 'Post' }), /Unknown/);
  assert.throws(() => prepareContribution('comment', { ...comment, observation_id: -1 }), /positive/);
  await assert.rejects(() => publishDraft('unused', {}, { input: {}, output: {} }), /terminal/);
});

test('local draft shows and edits privately; cancelled and noninteractive reviews never post', async t => {
  const dir = await workspace(t);
  const created = await create('comment', comment);
  const id = created.draft_id;
  const file = join(dir, 'inaturalist-agent', 'contributions', id, 'draft.json');
  if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o077, 0);
  const body = 'Look\u001b[2J carefully\u202e.';
  const updated = await draft('edit', id, JSON.stringify({ ...comment, body }));
  assert.equal(updated.data.body, body);
  const io = terminal(() => 'yes');
  let posts = 0;
  assert.equal((await publishDraft(id, { account: user, request() { posts++; } }, io)).state, 'cancelled');
  assert.equal(posts, 0);
  assert.equal((await draft('show', id)).receipt, null);
  assert.match(io.text(), /observer/);
  assert.match(io.text(), /machine_generated_content/);
  assert.match(io.text(), /\\u001b/);
  assert.equal(io.text().includes('\u202e'), false);
});

test('posts the exact reviewed comment once and records which account and observation', async t => {
  await workspace(t);
  const { draft_id: id } = await create('comment', comment);
  const calls = [];
  const session = { ...activeSession, request(path, init) {
    calls.push([path,init]);
    const { comment: body } = JSON.parse(init.body);
    assert.deepEqual(body, { parent_type: 'Observation', parent_id: 987, body: comment.body });
    return posted({ ...body, id: 567, user: { id: 17 } });
  } };
  const result = await publishDraft(id, session, terminal());
  assert.equal(result.comment_id, 567);
  assert.equal(result.url, 'https://www.inaturalist.org/observations/987');
  assert.equal(calls[0][0], '/v1/comments');
  assert.equal(calls[0][1].method, 'POST');
  assert.deepEqual((await draft('show', id)).receipt.account, user);
  await assert.rejects(() => publishDraft(id, session, terminal()), /attempted/);
  await assert.rejects(() => draft('edit', id, JSON.stringify(comment)), /already attempted/);
  assert.equal(calls.length, 1);
});

test('editing during review invalidates the displayed version', async t => {
  await workspace(t);
  const { draft_id: id } = await create('comment', comment);
  const io = terminal(async (_, phrase) => {
    await draft('edit', id, JSON.stringify({ ...comment, body: 'updated' }));
    return phrase;
  });
  await assert.rejects(() => publishDraft(id, activeSession, io), /edited during review/);
  assert.equal((await draft('show', id)).receipt, null);
});

test('stdin edits allow other work and cannot overwrite a change made while waiting', async t => {
  await workspace(t);
  const { draft_id: id } = await create('comment', comment);
  const changed = { ...comment, body: 'Field notes from the other editor.' };
  async function* pendingInput() {
    await draft('edit', id, JSON.stringify(changed));
    yield Buffer.from(JSON.stringify(comment));
  }
  await assert.rejects(runContributionCommand('draft', ['edit', id, '-'], pendingInput()), /edited during review/);
  assert.deepEqual((await draft('show', id)).data, changed);
});

test('a session change during review leaves the draft available for a fresh review', async t => {
  await workspace(t);
  const { draft_id: id } = await create('comment', comment);
  let current = true;
  const session = {
    account: user,
    async assertCurrent() { if (!current) throw new Error('Signed out'); },
    request() { assert.fail('No write should start'); }
  };
  const io = terminal((_, phrase) => {
    current = false;
    return phrase;
  });
  await assert.rejects(publishDraft(id, session, io), /Signed out/);
  assert.equal((await draft('show', id)).receipt, null);
  await draft('edit', id, JSON.stringify(comment));
});

test('a raced submit or lost response cannot duplicate a post', async t => {
  await workspace(t);
  const { draft_id: id } = await create('comment', comment);
  const latch = new PassThrough();
  const entered = once(latch, 'data');
  let posts = 0;
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const session = { ...activeSession, async request() {
    posts++;
    latch.write('started');
    await wait;
    throw new Error('connection closed');
  } };
  const first = publishDraft(id, session, terminal());
  await entered;
  await assert.rejects(() => publishDraft(id, session, terminal()), /attempted/);
  release();
  await assert.rejects(first, /Check https:.*987/);
  assert.equal(posts, 1);
  assert.equal((await draft('show', id)).receipt.state, 'check_on_inaturalist');
});

test('checks file identity and attaches precisely the reviewed evidence to the created observation', async t => {
  const root = await workspace(t);
  for (const [extension, bytes, item] of [
    ['png', Buffer.from([137,80,78,71,13,10,26,10,1]), 'photo'],
    ['wav', Buffer.from('RIFF1234WAVEpayload'), 'sound']
  ]) {
    const path = join(root, 'user-recording.' + extension);
    await writeFile(path, bytes);
    const captive = item === 'photo';
    const { draft_id: id, evidence } = await create('observation', { observed_on: '2025-11-04', media: path, captive });
    const io = terminal(async (text, phrase) => {
      assert.ok(text.includes(evidence.sha256));
      await writeFile(path, 'changed after user saw hash');
      return phrase;
    });
    const calls = [];
    const session = { ...activeSession, async request(endpoint, init) {
      calls.push(endpoint);
      if (endpoint === '/v1/observations') {
        assert.deepEqual(JSON.parse(init.body), { observation: { observed_on_string: '2025-11-04', geoprivacy: 'private', captive_flag: captive, uuid: id } });
        return posted({ id: 90, uuid: id, user: { id: 17 } });
      }
      const body = init.body;
      assert.equal(body.get('observation_' + item + '[observation_id]'), '90');
      assert.deepEqual(Buffer.from(await body.get('file').arrayBuffer()), bytes);
      const uuid = body.get('observation_' + item + '[uuid]');
      assert.match(uuid, /^[0-9a-f-]{36}$/);
      return posted(item === 'sound' ? { id: 44, uuid, sound: { id: 47 } } :
        { id: 44, uuid, observation_id: 90, photo_id: 47 });
    } };
    const result = await publishDraft(id, session, io);
    assert.equal(result.state, 'published');
    assert.equal(result[item + '_id'], 47);
    assert.deepEqual(calls, ['/v1/observations', '/v1/observation_' + item + 's']);
  }
});

test('changed source file or an unexpected response never becomes a verified upload', async t => {
  const root = await workspace(t);
  const path = join(root, 'moth.jpg');
  const bytes = Buffer.from([255,216,255,1]);
  await writeFile(path, bytes);
  const { draft_id: id } = await create('observation', { observed_on: '2025-11-04', media: path });
  await writeFile(path, Buffer.from([255,216,255,2]));
  await assert.rejects(() => publishDraft(id, { account: user }, terminal()), /media changed/);
  await writeFile(path, bytes);
  const endpoints = [];
  const session = { ...activeSession, request(endpoint, init) {
    endpoints.push(endpoint);
    if (endpoint === '/v1/observations') return posted({ id: 99, uuid: id, user_id: 17 });
    return posted({ id: 13, uuid: init.body.get('observation_photo[uuid]'), photo_id: 15, observation_id: 400 });
  } };
  await assert.rejects(() => publishDraft(id, session, terminal()), /observations\/99.*media/);
  assert.deepEqual(endpoints, ['/v1/observations', '/v1/observation_photos']);
  const { receipt } = await draft('show',id);
  assert.equal(receipt.observation_id, 99);
  assert.equal(receipt.state, 'check_on_inaturalist');
  assert.equal(receipt.photo_id, undefined);
  await assert.rejects(() => publishDraft(id, session, terminal()), /attempted/);
});
