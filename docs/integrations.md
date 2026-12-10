# Put a field record to work

## An animal question on a website

Resolve the species and region the visitor actually named. Call `search_observations` with their IDs and the displayed dates. Use `results[].url`, `taxon`, `observed_on` when present, and `quality_grade` for the cards. Escape all text if you render HTML. Display a broader search region once for the page. The observation's `sensitive` flag suppresses certain details. Use only returned public fields.

For a static guide, run the query at build time and keep its `source_url` and `retrieved_at` with the cards. Replace the cached file atomically after a successful lookup. A fresh empty page, a stale successful snapshot and an unavailable API should produce different reader-facing states. A server-side Animal Mode can reuse one `createClient()` instance across visitor requests. The browser needs only the small card payload.

## A field recording for an editor

```sh
node bin/inat.mjs find_media '{"taxon_id":65979,"type":"sound","licenses":["cc0","cc-by"],"limit":3}'
```

Select one item in an observation's `media` array. Keep its ID, `review_url`, direct URL, supplied attribution, license and the parent observation URL. `observer` is the account on the observation. The sound's own attribution can name someone else. For the launch example, inspect observation `404005889` and sound `2175670`. EPRS can take the observation ID into its existing recording intake, freeze the original file and verify which call is audible. [Worked example and credits](credits.md)

## A seasonal comparison for a managed job

Run `node examples/compare-junes.mjs`. Four anonymous API reads compare Oregon bullfrog reports with all amphibian reports in the same Junes. Each result includes both source queries and retrieval times. The ratio measures the bullfrog share of research-grade wild amphibian reports for those dates. It can change when someone adds an old observation or revises an ID.

For an agent job, keep `createClient()` alive across the steps. For large studies use the appropriate export. For an alert, keep observation IDs in your consuming app, deduplicate on those IDs and mark a record delivered only after your own delivery receipt. Follow your destination's audience and publishing rules.
