import { setTimeout as delay } from "node:timers/promises";

const DAY = 86_400_000;
const MAX_REQUESTS = 9_900;
const CACHE_MS = 5 * 60_000;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const CONTACT = "inaturalist-agent (+https://github.com/Shane-Neeley/inaturalist-agent)";

function retryTime(value, now) {
  if (value && /^\d+$/.test(value)) return Math.max(1000, Number(value) * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(1000, date - now) : 60_000;
}

async function readJson(response) {
  const tooLarge = "iNaturalist response exceeded 4 MiB. Use a smaller page or narrower filters.";
  if (Number(response.headers.get("Content-Length")) > MAX_RESPONSE_BYTES) {
    await response.body?.cancel();
    throw new Error(tooLarge);
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("iNaturalist returned an empty response.");
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error(tooLarge);
      }
      chunks.push(value);
    }
  } catch (error) {
    if (["AbortError", "TimeoutError"].includes(error?.name)) throw new Error("iNaturalist response timed out.");
    throw error;
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new Error("iNaturalist returned unreadable JSON.");
  }
}

export function createTransport({ fetchImpl = globalThis.fetch, now = Date.now, sleep = delay, timeoutMs = 15_000 } = {}) {
  const cache = new Map();
  const active = new Map();
  const calls = [];
  let tail = Promise.resolve();
  let lastStart = -Infinity;
  let blockedUntil = 0;

  function checkCooldown() {
    if (now() < blockedUntil) throw new Error(`iNaturalist rate limit (429). Try again in ${Math.ceil((blockedUntil - now()) / 1000)} seconds.`);
  }

  async function fetchPage(url) {
    checkCooldown();
    const wait = lastStart + 1100 - now();
    if (wait > 0) await sleep(wait);
    const start = now();
    while (calls.length && calls[0] <= start - DAY) calls.shift();
    if (calls.length >= MAX_REQUESTS) throw new Error("Daily iNaturalist request budget reached. Use a bulk export or wait for the budget to reset.");
    calls.push(start);
    lastStart = start;
    let response;
    try {
      response = await fetchImpl(url, {
        method: "GET", redirect: "error", signal: AbortSignal.timeout(timeoutMs),
        headers: { Accept: "application/json", "User-Agent": CONTACT }
      });
    } catch (error) {
      const reason = ["TimeoutError", "AbortError"].includes(error?.name) ? "timed out" : "could not reach the API";
      throw new Error(`iNaturalist request ${reason}.`);
    }
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 429) {
        blockedUntil = now() + retryTime(response.headers.get("Retry-After"), now());
        checkCooldown();
      }
      if (response.status === 422) throw new Error("iNaturalist rejected the query (422). Verify the IDs and filters.");
      throw new Error(`iNaturalist returned HTTP ${response.status}.`);
    }
    return { payload: await readJson(response), retrieved_at: new Date(now()).toISOString() };
  }

  // Cache normalized cards only. Queued callers share pacing and a single in-flight request per query.
  return async function read(url, normalize, view = "") {
    const key = url.href + "#" + view;
    const hit = cache.get(key);
    if (hit && hit.expires > now()) return structuredClone(hit.value);
    checkCooldown();
    if (!active.has(key)) {
      if (active.size >= 12) throw new Error("iNaturalist request queue is full. Let current calls finish first.");
      const pending = tail.then(async () => {
        const { payload, retrieved_at } = await fetchPage(url);
        const value = normalize(payload, retrieved_at);
        if (cache.size >= 128) cache.delete(cache.keys().next().value);
        cache.set(key, { expires: now() + CACHE_MS, value });
        return value;
      }).finally(() => active.delete(key));
      tail = pending.catch(() => {});
      active.set(key, pending);
    }
    return structuredClone(await active.get(key));
  };
}
