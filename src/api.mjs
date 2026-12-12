import { hotspotSample, toolDefinitions, validateArguments } from "./api-schema.mjs";
import { prepareContribution } from "./contribution-input.mjs";
import { createTransport } from "./api-transport.mjs";

export { toolDefinitions };

const API = "https://api.inaturalist.org/v2/";
const SITE = "https://www.inaturalist.org";
const TAXON = "(id:!t,name:!t,preferred_common_name:!t,rank:!t,iconic_taxon_name:!t,threatened:!t)";
const PHOTO = "(id:!t,hidden:!t,license_code:!t,attribution:!t,medium_url:!t,url:!t)";
const SOUND = "(id:!t,hidden:!t,license_code:!t,attribution:!t,file_url:!t,file_content_type:!t)";
const CARD = `id:!t,observed_on:!t,quality_grade:!t,captive:!t,obscured:!t,geoprivacy:!t,taxon_geoprivacy:!t,license_code:!t,user:(login:!t),taxon:${TAXON}`;
const COMMENT = "(id:!t,body:!t,created_at:!t,hidden:!t,user:(login:!t))";
const IDENTIFICATION = "(id:!t,body:!t,created_at:!t,hidden:!t,spam:!t,current:!t,user:(login:!t),taxon:(id:!t,name:!t))";
const singleObservation = name => name === "get_observation" || name === "get_observation_discussion";
const MAX_ASSETS = 12;
const allowedMediaHosts = new Set([
  "static.inaturalist.org", "inaturalist-open-data.s3.amazonaws.com",
  "inaturalist-open-data.s3.us-west-2.amazonaws.com"
]);

const lookups = {
  resolve_taxa: ["taxa", TAXON],
  resolve_places: ["places", "id,display_name,name,admin_level"],
  resolve_projects: ["projects", "id,title,project_type,slug"]
};

function queryUrl(name, args) {
  const limit = args.limit ?? 5;
  if (Object.hasOwn(lookups, name)) {
    const [path, fields] = lookups[name];
    const url = new URL(path, API);
    url.search = new URLSearchParams({ q: args.query.trim(), per_page: limit, fields });
    return url;
  }
  const paths = { count_species: "observations/species_counts", seasonality: "observations/histogram" };
  const url = new URL(paths[name] ?? "observations", API);
  if (singleObservation(name)) {
    const extra = name === "get_observation_discussion" ? `comments:${COMMENT},identifications:${IDENTIFICATION}` : `photos:${PHOTO},sounds:${SOUND}`;
    url.search = new URLSearchParams({ id: args.id, per_page: 1, fields: `(${CARD},${extra})` });
    return url;
  }
  for (const key of ["taxon_id", "place_id", "project_id", "user_login", "d1", "d2", "quality_grade"]) {
    if (args[key] !== undefined) url.searchParams.set(key, args[key]);
  }
  if (args.hotspot_sample) {
    const { bbox } = hotspotSample(args.hotspot_sample);
    ["swlat", "swlng", "nelat", "nelng"].forEach((key, i) => url.searchParams.set(key, bbox[i]));
  }
  if (args.captive !== "any") url.searchParams.set("captive", args.captive ?? false);
  if (name === "seasonality") {
    url.searchParams.set("interval", "month_of_year");
    url.searchParams.set("date_field", "observed");
    return url;
  }
  url.searchParams.set("per_page", limit);
  url.searchParams.set("page", args.page ?? 1);
  if (name === "count_species") {
    if (args.hrank) url.searchParams.set("hrank", args.hrank);
    url.searchParams.set("fields", `(count:!t,taxon:${TAXON})`);
    return url;
  }
  url.searchParams.set("order_by", "observed_on");
  url.searchParams.set("order", "desc");
  let fields = CARD;
  if (name === "find_media") {
    const mediaKey = args.type === "sound" ? "sounds" : "photos";
    url.searchParams.set(mediaKey, "true");
    if (args.licenses) url.searchParams.set(`${args.type}_license`, [...args.licenses].sort().join(","));
    fields += `,${mediaKey}:${args.type === "sound" ? SOUND : PHOTO}`;
  }
  url.searchParams.set("fields", `(${fields})`);
  return url;
}

function naturalNumber(value) {
  return Number.isSafeInteger(value) && value >= 0;
}
function idOf(item) {
  if (!Number.isSafeInteger(item?.id) || item.id <= 0) throw new Error("iNaturalist returned an invalid record ID.");
  return item.id;
}
function text(value, maxLength = 200) {
  if (typeof value !== "string") return null;
  return value.replace(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, maxLength) || null;
}
function taxon(item) {
  if (!item) return null;
  const id = idOf(item);
  return {
    id, scientific_name: text(item.name), common_name: text(item.preferred_common_name),
    rank: text(item.rank), iconic_taxon_name: text(item.iconic_taxon_name),
    url: `${SITE}/taxa/${id}`
  };
}
function entity(name, item) {
  const id = idOf(item);
  if (name === "resolve_taxa") return taxon(item);
  if (name === "resolve_places") return {
    id, name: text(item.display_name) ?? text(item.name), admin_level: item.admin_level ?? null,
    url: `${SITE}/places/${id}`
  };
  return { id, title: text(item.title), project_type: text(item.project_type), url: `${SITE}/projects/${id}` };
}

function mediaUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (allowedMediaHosts.has(url.hostname) || url.hostname.endsWith(".staticflickr.com")) ? url.href : null;
  } catch {
    return null;
  }
}

function licenseCode(value) {
  return text(value, 32)?.toLowerCase() ?? null;
}

function credit(value) {
  // A partial credit can omit a creator or a license condition. Refer to the
  // asset page when the supplied credit exceeds the size of an evidence card.
  return typeof value === "string" && value.length <= 1024 ? text(value, 1024) : null;
}

function collectMedia(row, type, licenses, observationUrl) {
  const input = type === "sound" ? row.sounds : row.photos;
  const matches = (input ?? []).filter((item) =>
    item && !item.hidden && (!licenses || licenses.includes(licenseCode(item.license_code))));
  const results = matches.slice(0, MAX_ASSETS).map((item) => {
    const id = idOf(item);
    const url = type === "sound" ? mediaUrl(item.file_url) : mediaUrl(item.medium_url) ?? mediaUrl(item.url);
    return {
      id, type, observation_url: observationUrl, url,
      content_type: type === "sound" ? text(item.file_content_type) : null,
      license_code: licenseCode(item.license_code), attribution: credit(item.attribution),
      review_url: type === "photo" ? `${SITE}/photos/${id}` : observationUrl
    };
  });
  return { results, truncated: matches.length > MAX_ASSETS };
}

function discussion(row, sensitive, limit) {
  if (sensitive) return { withheld: true, events: [], truncated: false };
  const events = [];
  for (const [kind, entries] of [["comment", row.comments], ["identification", row.identifications]]) {
    for (const item of entries ?? []) {
      if (!item || item.hidden || item.spam) continue;
      const body = typeof item.body === "string" ? item.body.trim() : "";
      const event = { kind, id: idOf(item), user: text(item.user?.login, 64),
        created_at: text(item.created_at, 40), body: text(body, 2000), body_truncated: body.length > 2000 };
      if (kind === "identification") {
        event.taxon = taxon(item.taxon);
        event.current = typeof item.current === "boolean" ? item.current : null;
      }
      events.push(event);
    }
  }
  events.sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || b.id - a.id);
  return { withheld: false, events: events.slice(0, limit), truncated: events.length > limit };
}

function observation(row, name, args) {
  const id = idOf(row);
  const url = `${SITE}/observations/${id}`;
  // Request no coordinates or free-text locality, even for open observations.
  // Omit time and observer for potentially sensitive cards as well.
  const sensitive = Boolean(row.obscured || row.taxon?.threatened ||
    [row.geoprivacy, row.taxon_geoprivacy].some((value) => value && value !== "open"));
  const card = {
    id, url, taxon: taxon(row.taxon), quality_grade: text(row.quality_grade),
    captive: typeof row.captive === "boolean" ? row.captive : null,
    observed_on: sensitive ? null : text(row.observed_on, 10),
    observer: sensitive ? null : text(row.user?.login, 64), sensitive,
    observation_license_code: licenseCode(row.license_code)
  };
  if (name === "find_media" || name === "get_observation") {
    const types = name === "find_media" ? [args.type] : ["photo", "sound"];
    const groups = types.map((type) => collectMedia(row, type, args.licenses, url));
    card.media = groups.flatMap((group) => group.results);
    card.media_truncated = groups.some((group) => group.truncated);
  }
  if (name === "get_observation_discussion") card.discussion = discussion(row, sensitive, args.limit ?? 5);
  return card;
}

function months(payload, base) {
  const bins = payload?.results?.month_of_year;
  if (!bins || Array.isArray(bins) || typeof bins !== "object") throw new Error("iNaturalist returned an invalid month histogram.");
  const results = Object.entries(bins).map(([key, count]) => {
    const month = Number(key);
    if (!/^(?:[1-9]|1[0-2])$/.test(key) || !naturalNumber(count)) throw new Error("iNaturalist returned an invalid month bucket.");
    return { month, count };
  }).sort((a, b) => a.month - b.month);
  return {
    ...base, total_results: results.reduce((total, bin) => total + bin.count, 0),
    total_unit: "observations", page: 1, per_page: results.length, has_more: false, next_page: null, results
  };
}

function normalize(name, args, url, payload, retrieved_at) {
  const base = { source_url: url.href, retrieved_at };
  if (args.hotspot_sample) {
    const { id, name: region, sample } = hotspotSample(args.hotspot_sample);
    base.hotspot_sample = {
      id, name: region, sample, study_url: "https://doi.org/10.1126/sciadv.aeg8389",
      scope: "Results cover one local search rectangle. They cannot establish individual hotspot membership or represent the entire region."
    };
  }
  if (name === "seasonality") return months(payload, base);
  if (!Array.isArray(payload?.results) || !naturalNumber(payload.total_results) ||
      !Number.isSafeInteger(payload.page) || payload.page < 1 || !naturalNumber(payload.per_page) ||
      (payload.per_page === 0 && (payload.total_results !== 0 || payload.results.length !== 0))) {
    throw new Error("iNaturalist returned an invalid results page.");
  }
  const { page, per_page, total_results } = payload;
  let results;
  let total_unit;
  const lookup = Object.hasOwn(lookups, name);
  if (lookup) {
    results = payload.results.map((row) => entity(name, row));
    total_unit = lookups[name][0];
  } else if (name === "count_species") {
    results = payload.results.map((row) => {
      if (!naturalNumber(row.count) || !row.taxon) throw new Error("iNaturalist returned an invalid species count.");
      return { taxon: taxon(row.taxon), count: row.count };
    });
    total_unit = "taxa";
  } else {
    if (singleObservation(name) && !payload.results.length) throw new Error("Public observation not found.");
    if (singleObservation(name) && (payload.results.length !== 1 || payload.results[0]?.id !== args.id)) {
      throw new Error("iNaturalist returned a different observation than requested.");
    }
    results = payload.results.map((row) => observation(row, name, args));
    if (name === "find_media") results = results.filter((row) => row.media.length);
    total_unit = name === "find_media" ? "candidate_observations" : "observations";
  }
  const hasMore = page * per_page < total_results;
  return {
    ...base, total_results, total_unit, page, per_page, has_more: hasMore,
    next_page: !lookup && hasMore && page < 50 ? page + 1 : null, results
  };
}

export function createClient(options) {
  const read = createTransport(options);
  return {
    async call(name, args = {}) {
      validateArguments(name, args);
      if (name === "prepare_contribution") {
        const { kind, ...fields } = args;
        const input = prepareContribution(kind, fields);
        const web_url = kind === "comment" ? `${SITE}/observations/${input.observation_id}` : `${SITE}/observations/upload`;
        return { kind, input, web_url, status: "draft", review: "Review this individual item before submitting it on iNaturalist." };
      }
      // Stabilize inputs before putting the request in the shared queue.
      const validated = structuredClone(args);
      const url = queryUrl(name, validated);
      return read(url, (payload, retrievedAt) => normalize(name, validated, url, payload, retrievedAt), name === "get_observation_discussion" ? String(validated.limit ?? 5) : "");
    }
  };
}

export const callTool = createClient().call;
