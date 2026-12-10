// A reproducible worked example for field walks, editorial research and classroom reports.
import { createClient } from "../src/api.mjs";

const client = createClient();
const oregon = 10;
const bullfrog = 65979;
const amphibians = 20978;

async function juneReports(year, taxon_id) {
  const page = await client.call("search_observations", {
    place_id: oregon,
    taxon_id,
    quality_grade: "research",
    captive: false,
    d1: `${year}-06-01`,
    d2: `${year}-06-30`,
    limit: 1,
  });
  return {
    count: page.total_results,
    unit: page.total_unit,
    query: page.source_url,
    retrieved_at: page.retrieved_at,
  };
}

const comparison = [];
for (const year of [2024, 2025]) {
  const focal = await juneReports(year, bullfrog);
  const group = await juneReports(year, amphibians);
  comparison.push({
    year,
    focal,
    group,
    fraction_of_reports: group.count ? focal.count / group.count : null,
  });
}
console.log(JSON.stringify(comparison, null, 2));
