import { extname } from 'node:path';

const positiveId = n => Number.isSafeInteger(n) && n > 0;
export const formats = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

function trimChecked(value, key, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Invalid ' + key + '.');
  return value;
}

// Pure normalization for agent hosts. Files are opened only by the local CLI.
export function prepareContribution(kind, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected a JSON object.');
  const fields = kind === 'comment' ? ['observation_id', 'body'] :
    ['observed_on', 'media', 'description', 'species_guess', 'latitude', 'longitude', 'geoprivacy', 'captive'];
  if (!['observation', 'comment'].includes(kind) || Object.keys(input).some(k => !fields.includes(k))) {
    throw new Error('Unknown contribution kind or field.');
  }
  if (kind === 'comment') {
    if (!positiveId(input.observation_id)) throw new Error('Use a positive observation_id.');
    return { observation_id: input.observation_id, body: trimChecked(input.body, 'body', 10000) };
  }
  const { observed_on, media, geoprivacy = 'private' } = input;
  if (typeof observed_on !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(observed_on)
    || !Number.isFinite(Date.parse(observed_on)) || new Date(observed_on).toISOString().slice(0, 10) !== observed_on) {
    throw new Error('Use a real observed_on date in YYYY-MM-DD format.');
  }
  trimChecked(media, 'local media path', 4096);
  if (!Object.hasOwn(formats, extname(media).toLowerCase())) throw new Error('Choose one local JPEG, PNG, WAV, or MP3 file.');
  if (!['private', 'obscured', 'open'].includes(geoprivacy)) throw new Error('Invalid geoprivacy.');
  const result = { observed_on, geoprivacy, media };
  if (Object.hasOwn(input, 'captive')) {
    if (typeof input.captive !== 'boolean') throw new Error('Use true or false for captive.');
    result.captive = input.captive;
  }
  for (const field of ['species_guess', 'description']) {
    if (Object.hasOwn(input, field)) result[field] = trimChecked(input[field], field, field === 'description' ? 10000 : 256);
  }
  if ('latitude' in input || 'longitude' in input) {
    for (const [field, limit] of [['latitude', 90], ['longitude', 180]]) {
      if (!Number.isFinite(input[field]) || Math.abs(input[field]) > limit) throw new Error('Use a valid latitude and longitude pair.');
      result[field] = input[field];
    }
  }
  return result;
}
