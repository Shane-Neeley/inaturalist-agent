import samples from "./hotspot-samples.json" with { type: "json" };

const integer = (description, maximum = Number.MAX_SAFE_INTEGER) => ({
  type: "integer", minimum: 1, maximum, description
});
const string = (description, maxLength = 100) => ({
  type: "string", minLength: 1, maxLength, description
});
const date = (description) => ({ ...string(description, 10), format: "date" });

const query = string("Name or search term. Check the returned candidates before choosing an ID.");
const limit = integer("Number of results per page (default 5, maximum 20).", 20);
const page = integer("One page per call. Keep filters and limit constant when paging.", 50);
const sampleScope = "Search a local rectangle for a biodiversity hotspot. Use the Figure 4 number from doi:10.1126/sciadv.aeg8389 and omit place_id. Results apply only to this rectangle.";
const sampleIndex = samples.map(({ id, name }) => `${id} ${name}`).join(", ");

export function hotspotSample(id) {
  const sample = samples.find(row => row.id === id);
  if (!sample) throw new Error("Unknown hotspot sample number.");
  return sample;
}

const scope = {
  taxon_id: integer("iNaturalist taxon ID. Includes descendants."),
  place_id: integer("iNaturalist place ID."),
  hotspot_sample: integer(`${sampleScope} See search_observations for the list.`, samples.length),
  project_id: integer("iNaturalist project ID."),
  user_login: { ...string("Public observer login.", 64), pattern: "^[A-Za-z0-9_.-]+$" },
  d1: date("First observed-on date, inclusive, YYYY-MM-DD."),
  d2: date("Last observed-on date, inclusive, YYYY-MM-DD."),
  quality_grade: { type: "string", enum: ["research", "needs_id", "casual"] },
  captive: { anyOf: [{ type: "boolean" }, { type: "string", enum: ["any"] }], description: "False (default) selects wild observations. True selects captive or cultivated observations. Use any for a whole project or observer history." }
};
const controls = { ...scope, page, limit };
const scopeFields = ["taxon_id", "place_id", "hotspot_sample", "project_id", "user_login", "d1", "d2"];
const licenses = {
  type: "array", minItems: 1, maxItems: 7, uniqueItems: true,
  description: "Return only individual assets with these licenses. For a commercial remix, start with cc0 and cc-by, then verify the credit.",
  items: { type: "string", enum: ["cc0", "cc-by", "cc-by-sa", "cc-by-nd", "cc-by-nc", "cc-by-nc-sa", "cc-by-nc-nd"] }
};

function tool(name, description, properties, required = []) {
  const inputSchema = { type: "object", properties, required, additionalProperties: false };
  return { name, description, inputSchema };
}

export const toolDefinitions = [
  tool("resolve_taxa", "Find taxon candidates by scientific or common name, with rank, ID and source link.", { query, limit }, ["query"]),
  tool("resolve_places", "Find named places and their iNaturalist IDs for a regional query.", { query, limit }, ["query"]),
  tool("resolve_projects", "Look up public iNaturalist projects by name before searching their observations.", { query, limit }, ["query"]),
  tool("get_observation", "Read a linked public observation with its grade and individually credited photo and sound records.", { id: integer("Numeric ID from an iNaturalist observation URL.") }, ["id"]),
  tool("get_observation_discussion", "Read recent visible comments and identifications on one public observation before preparing a relevant reply. Sensitive threads link back to the site.", { id: integer("Observation ID."), limit }, ["id"]),
  tool("prepare_contribution", "Prepare one person’s observation or comment for review. Returns portable JSON and the official web destination. No files are opened or posted. Add precise coordinates locally.", {
    kind: { type: "string", enum: ["observation", "comment"] },
    observation_id: integer("Required for a comment. Public observation that should receive it."),
    body: { type: "string", minLength: 1, maxLength: 10000, description: "The person's exact proposed comment." },
    observed_on: date("Required for an observation. Date the person encountered the organism."),
    media: string("Required for an observation. Local original JPEG, PNG, WAV or MP3 filename on the observer's computer.", 4096),
    description: { type: "string", minLength: 1, maxLength: 10000, description: "First-hand field notes." },
    species_guess: string("Name the observer can support.", 256),
    captive: { type: "boolean", description: "True for a captive animal or cultivated plant." },
    geoprivacy: { type: "string", enum: ["private", "obscured", "open"] }
  }, ["kind"]),
  tool("search_observations", "Read one page of observations (wild by default) in a taxon, place, project, observer or date scope. The total counts observations.", {
    ...controls,
    hotspot_sample: integer(`${sampleScope} ${sampleIndex}.`, samples.length)
  }),
  tool("count_species", "Rank taxa by observation count. The total counts taxa and can include broader IDs. Use hrank=species for a species-level summary.", {
    ...controls,
    hrank: { type: "string", enum: ["species"], description: "Limit the source observations to identifications at species rank or finer. Omit for all ranks." }
  }),
  tool("seasonality", "Count observations by calendar month across an inclusive date window. Use matching filters across periods to interpret reporting effort.", scope, ["d1", "d2"]),
  tool("find_media", "Find observations with photos or sound, with each matching asset's own license and credit. The total counts candidate observations.", {
    ...controls, type: { type: "string", enum: ["photo", "sound"] }, licenses
  }, ["type"])
];

function validateValue(key, value, schema) {
  if (key === "captive" && typeof value !== "boolean" && value !== "any") throw new Error("captive must be true, false or any.");
  if (schema.type === "integer" && (!Number.isSafeInteger(value) || value < schema.minimum || value > schema.maximum)) {
    throw new Error(`${key} must be an integer from ${schema.minimum} to ${schema.maximum}.`);
  }
  if (schema.type === "boolean" && typeof value !== "boolean") throw new Error(`${key} must be a boolean.`);
  if (schema.type === "string") {
    if (typeof value !== "string" || !value.trim() || value.length < (schema.minLength ?? 1) || value.length > (schema.maxLength ?? Infinity) || /[\x00-\x1f\x7f]/.test(value)) {
      throw new Error(`${key} must be a nonempty string within the allowed length.`);
    }
    if (schema.enum && !schema.enum.includes(value)) throw new Error(`${key} must be one of ${schema.enum.join(", ")}.`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) throw new Error(`Invalid ${key}.`);
    if (schema.format === "date") {
      const time = Date.parse(`${value}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) {
        throw new Error(`${key} must be a valid YYYY-MM-DD date.`);
      }
    }
  }
  if (schema.type === "array") {
    if (!Array.isArray(value) || value.length < schema.minItems || value.length > schema.maxItems || new Set(value).size !== value.length) {
      throw new Error(`${key} must be a nonempty array of distinct license codes.`);
    }
    for (const item of value) validateValue(key, item, schema.items);
  }
}

export function validateArguments(name, args) {
  const schema = toolDefinitions.find((definition) => definition.name === name)?.inputSchema;
  if (!schema) throw new Error(`Unknown iNaturalist tool: ${name}.`);
  if (args === null || typeof args !== "object" || Array.isArray(args)) throw new Error("Arguments must be an object.");
  for (const key of schema.required) {
    if (!Object.hasOwn(args, key)) throw new Error(`Missing required argument: ${key}.`);
  }
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(schema.properties, key)) throw new Error(`Unknown argument: ${key}.`);
    // The contribution normalizer validates kind-specific fields and permits multiline notes.
    if (name !== "prepare_contribution") validateValue(key, value, schema.properties[key]);
  }
  if (args.place_id && args.hotspot_sample) throw new Error("Choose either place_id or hotspot_sample.");
  if (["search_observations", "count_species", "find_media"].includes(name) && !scopeFields.some((key) => Object.hasOwn(args, key))) throw new Error("Supply a taxon, place, hotspot sample, project, observer, or observed-on date to scope this query.");
  if (args.d1 && args.d2 && args.d1 > args.d2) throw new Error("d1 must be on or before d2.");
}
