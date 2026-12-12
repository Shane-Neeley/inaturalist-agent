import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { mkdir, open, readFile, rename, rmdir, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, isAbsolute, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { getAccountSession } from './account.mjs';
import { formats, prepareContribution } from './contribution-input.mjs';

const positiveId = n => Number.isSafeInteger(n) && n > 0;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const obsUrl = id => 'https://www.inaturalist.org/observations/' + id;
const maxMedia = 20 * 1024 * 1024;
const help = 'Use draft comment|observation JSON, draft show ID, draft edit ID JSON, or publish ID.';
const draftId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

async function loadEvidence(path) {
  const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || !stat.size || stat.size > maxMedia) throw new Error('Choose a nonempty regular media file up to 20 MiB.');
    const buffer = Buffer.alloc(stat.size + 1);
    let size = 0;
    while (size < buffer.length) {
      const { bytesRead } = await file.read(buffer, size, buffer.length - size, null);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size !== stat.size) throw new Error('Media changed while reading. Review the file again.');
    const bytes = buffer.subarray(0, size);
    const type = formats[extname(path).toLowerCase()];
    const matches = {
      'image/jpeg': bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])),
      'image/png': bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      'audio/wav': bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE',
      'audio/mpeg': bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 255 && (bytes[1] & 224) === 224)
    };
    if (!matches[type]) throw new Error('Media header does not match its filename extension.');
    return { bytes, metadata: { type, size, sha256: hash(bytes) } };
  } finally { await file.close(); }
}

async function payload(kind, input) {
  const data = prepareContribution(kind, input);
  if (kind === 'comment') return { kind, data };
  data.media = resolve(data.media);
  return { kind, data, evidence: (await loadEvidence(data.media)).metadata };
}

function directory(id) {
  if (typeof id !== 'string' || !draftId.test(id)) throw new Error('Use a draft ID returned by this CLI.');
  const custom = process.env.XDG_STATE_HOME;
  const root = custom && isAbsolute(custom) ? custom : join(homedir(), '.local', 'state');
  return join(root, 'inaturalist-agent', 'contributions', id);
}

async function readDraft(id) { return JSON.parse(await readFile(join(directory(id), 'draft.json'), 'utf8')); }
async function readReceipt(id) {
  try { return JSON.parse(await readFile(join(directory(id), 'receipt.json'), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
async function save(id, name, object) {
  const target = join(directory(id), name + '.json');
  const temp = target + '.' + randomUUID();
  try {
    await writeFile(temp, JSON.stringify(object) + '\n', { mode: 0o600, flag: 'wx', flush: true });
    await rename(temp, target);
  } finally { await unlink(temp).catch(error => { if (error.code !== 'ENOENT') throw error; }); }
}
async function whileEditable(id, original, update) {
  const lock = join(directory(id), '.editing');
  try { await mkdir(lock, { mode: 0o700 }); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('Another operation holds this draft. Inspect it with draft show.');
    throw error;
  }
  try {
    if (await readReceipt(id)) throw new Error('This draft was already attempted. Use draft show and check iNaturalist before taking another action.');
    if (JSON.stringify(await readDraft(id)) !== JSON.stringify(original)) {
      throw new Error('This draft was edited during review. Review the new version.');
    }
    return await update();
  } finally { await rmdir(lock); }
}

function safeDisplay(object) {
  // JSON escapes C0 controls. Also show Unicode controls that can reorder or hide terminal text.
  return JSON.stringify(object, null, 2).replace(/[\p{Cf}\u007f-\u009f\u2028\u2029]/gu,
    ch => '\\u{' + ch.codePointAt(0).toString(16) + '}');
}
async function terminalReview(preview, input, output) {
  const expected = 'publish ' + randomUUID().slice(0, 8);
  const rl = createInterface({ input, output, terminal: false });
  try {
    output.write(safeDisplay(preview) + '\n');
    output.write('iNaturalist requires a person to curate each contribution. Review this individual item and its evidence. Generic automated comments do not belong here. https://www.inaturalist.org/pages/machine_generated_content\n');
    if (preview.kind === 'observation') {
      output.write('Review your original evidence, date, and location. iNaturalist receives the original file, including embedded metadata. Account license defaults apply.\n');
    }
    const answer = await rl.question('To publish this item, type ' + expected + '. Anything else cancels: ');
    return answer === expected;
  } finally { rl.close(); }
}

async function post(session, endpoint, body) {
  const init = body instanceof FormData ? { body } :
    { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } };
  const response = await session.request('/v1/' + endpoint, { ...init, method: 'POST' });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('iNaturalist returned HTTP ' + response.status + '.');
  }
  const result = await response.json();
  if (!positiveId(result?.id)) throw new Error('iNaturalist did not return a record ID.');
  return result;
}

// One atomically recorded attempt per draft. Save a known observation before the separate media request.
export async function publishDraft(id, session, { input = process.stdin, output = process.stderr } = {}) {
  if (!input.isTTY || !output.isTTY) throw new Error('Publish requires an interactive terminal for review.');
  const draft = await readDraft(id);
  if (await readReceipt(id)) throw new Error('Already attempted. Inspect draft show and the iNaturalist record.');
  const { kind, data: raw } = draft;
  const data = prepareContribution(kind, raw);
  const media = kind === 'observation' ? await loadEvidence(data.media) : null;
  if (media && media.metadata.sha256 !== draft.evidence?.sha256) throw new Error('The media changed. Edit the draft and review it again.');
  const { account } = session;
  const receipt = { draft_id: id, account, state: 'sending', step: kind,
    url: kind === 'comment' ? obsUrl(data.observation_id) : 'https://www.inaturalist.org/observations?user_id=' + account.id };
  const preview = { account, destination: receipt.url, kind, data, ...(media && { evidence: media.metadata }) };
  if (!await terminalReview(preview, input, output)) return { draft_id: id, state: 'cancelled' };
  await session.assertCurrent();
  await whileEditable(id, draft, async () => {
    receipt.attempted_at = new Date().toISOString();
    await save(id, 'receipt', receipt);
  });
  try {
    if (kind === 'comment') {
      const result = await post(session, 'comments', { comment: { parent_type: 'Observation', parent_id: data.observation_id, body: data.body } });
      if (result.parent_id !== data.observation_id || result.parent_type !== 'Observation' || result.body !== data.body ||
        (result.user_id ?? result.user?.id) !== account.id) throw new Error('Unexpected comment, author, or observation in response.');
      receipt.comment_id = result.id;
    } else {
      const { media: path, observed_on, captive, ...fields } = data;
      if (captive !== undefined) fields.captive_flag = captive;
      const result = await post(session, 'observations', { observation: { ...fields, observed_on_string: observed_on, uuid: id } });
      if (result.uuid !== id || (result.user?.id ?? result.user_id) !== account.id) throw new Error('Unexpected account or observation UUID in response.');
      receipt.observation_id = result.id;
      receipt.url = obsUrl(result.id);
      receipt.step = 'media';
      receipt.attachment_uuid = randomUUID();
      await save(id, 'receipt', receipt);
      const type = media.metadata.type.startsWith('image/') ? 'photo' : 'sound';
      const form = new FormData();
      form.set('observation_' + type + '[observation_id]', String(result.id));
      form.set('observation_' + type + '[uuid]', receipt.attachment_uuid);
      form.set('file', new Blob([media.bytes], { type: media.metadata.type }), 'evidence' + extname(path).toLowerCase());
      const attachment = await post(session, 'observation_' + type + 's', form);
      const assetId = attachment[type + '_id'] ?? attachment[type]?.id;
      // Rails serializes sound attachments with a UUID and nested sound, without an observation_id.
      if (attachment.uuid !== receipt.attachment_uuid || !positiveId(assetId) ||
        (attachment.observation_id !== undefined && attachment.observation_id !== result.id)) {
        throw new Error('Unexpected media or observation in response.');
      }
      receipt[type + '_id'] = assetId;
    }
  } catch (error) {
    receipt.state = 'check_on_inaturalist';
    await save(id, 'receipt', receipt);
    throw new Error('Check ' + receipt.url + ' before any further action. Step: ' + receipt.step + '. No automatic retry. ' +
      (error.message?.startsWith('iNaturalist returned HTTP ') ? error.message : 'Could not verify the write.'));
  }
  receipt.state = 'published';
  await save(id, 'receipt', receipt);
  return receipt;
}

async function cliJson(arg, input) {
  if (arg !== '-') return JSON.parse(arg);
  const chunks = [];
  let size = 0;
  for await (const chunk of input) {
    size += chunk.length;
    if (size > 65536) throw new Error('Draft JSON exceeds 64 KiB.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function runContributionCommand(command, args, input = process.stdin) {
  if (command === 'publish' && args.length === 1) {
    if (!process.stdin.isTTY || !process.stderr.isTTY) throw new Error('Publish requires an interactive terminal for review.');
    directory(args[0]);
    return publishDraft(args[0], await getAccountSession());
  }
  if (command !== 'draft') throw new Error(help);
  const [action, key, raw] = args;
  if (action === 'show' && args.length === 2) return { draft_id: key, ...await readDraft(key), receipt: await readReceipt(key) };
  if (action === 'edit' && args.length === 3) {
    const original = await readDraft(key);
    if (await readReceipt(key)) throw new Error('This draft was already attempted. Check it with draft show.');
    // Read stdin and inspect media outside the lock. A competing edit invalidates this snapshot.
    const draft = await payload(original.kind, await cliJson(raw, input));
    await whileEditable(key, original, () => save(key, 'draft', draft));
    return { draft_id: key, ...draft };
  }
  if (!['comment', 'observation'].includes(action) || args.length !== 2) throw new Error(help);
  const draft = await payload(action, await cliJson(key, input));
  const id = randomUUID();
  await mkdir(directory(id), { recursive: true, mode: 0o700 });
  await save(id, 'draft', draft);
  return { draft_id: id, ...draft };
}
