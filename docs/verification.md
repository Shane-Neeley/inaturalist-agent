# Release checks

## One event, two questions

The [2025 Greater Portland–Vancouver City Nature Challenge](https://www.inaturalist.org/projects/225341) ran April 25–28. These are public results retrieved December 12, 2026 for the same observed dates and all grades. Each figure links to its query.

| Scope | Observations | Taxa at all ranks | Species-level tally |
| --- | ---: | ---: | ---: |
| Entire project | [8,437](https://api.inaturalist.org/v2/observations?project_id=225341&d1=2025-04-25&d2=2025-04-28&per_page=1&fields=id) | [1,297](https://api.inaturalist.org/v2/observations/species_counts?project_id=225341&d1=2025-04-25&d2=2025-04-28&per_page=1) | [1,143](https://api.inaturalist.org/v2/observations/species_counts?project_id=225341&d1=2025-04-25&d2=2025-04-28&hrank=species&per_page=1) |
| Wild only | [7,486](https://api.inaturalist.org/v2/observations?project_id=225341&d1=2025-04-25&d2=2025-04-28&captive=false&per_page=1&fields=id) | [1,084](https://api.inaturalist.org/v2/observations/species_counts?project_id=225341&d1=2025-04-25&d2=2025-04-28&captive=false&per_page=1) | [953](https://api.inaturalist.org/v2/observations/species_counts?project_id=225341&d1=2025-04-25&d2=2025-04-28&captive=false&hrank=species&per_page=1) |

Read `total_results` even when the query returns only one example. A record identified just to genus can contribute to the unrestricted tally. The species-level column uses the API's `hrank=species` filter on observations and counts the taxa returned for IDs at species rank or finer. New uploads and revised IDs can change these figures.

To reproduce the whole-event recap, use the same dates and project for both calls. For wild observations change `"any"` to `false` in both.

```sh
inat-agent search_observations '{"project_id":225341,"d1":"2025-04-25","d2":"2025-04-28","captive":"any","limit":1}'
inat-agent count_species '{"project_id":225341,"d1":"2025-04-25","d2":"2025-04-28","captive":"any","hrank":"species","limit":1}'
```

## Distribution in v0.2.1

- We downloaded the public desktop bundle, matched its SHA-256 checksum to the official registry, connected with the MCP SDK and created a private draft. The server advertised all ten tools. [MCP Registry record](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.Shane-Neeley%2Finaturalist-agent/versions/0.2.1) · [Release workflow](https://github.com/Shane-Neeley/inaturalist-agent/actions/runs/48722139579)
- With an empty npm cache and no global plugin on the executable path, the command from the VS Code install link retrieved American bullfrog sound 2175670 and its CC0 license. EPRS also found that sound through its own candidate-selection code. [Source observation](https://www.inaturalist.org/observations/404005889)
- All five skills installed from skills.sh in a clean Codex profile. GitHub Copilot CLI installed the plugin in an isolated profile, and Awesome Copilot's intake passed its independent install and skill checks. [Skills catalog](https://www.skills.sh/shane-neeley/inaturalist-agent) · [Copilot intake results](https://github.com/github/awesome-copilot/issues/7056#issuecomment-7611286999)
- Antigravity 1.5.28 and Gemini CLI 0.49.0 each installed from the public GitHub URL in a fresh profile. Each loaded five skills and connected to the server backed by the v0.2.1 package. [Google host setup](setup.md#google-antigravity-and-gemini-cli)

## Account workflows in v0.2.0

- The public API returned observation history including captive and cultivated records and a discussion containing identification and comment entries. The MCP draft tool produced an official web destination with networking disabled.
- An OAuth test opens a real loopback callback listener and simulates iNaturalist’s token and identity responses. The write tests simulate each iNaturalist response, including a lost response, a changed file, concurrent publish attempts and a partially completed upload.
- GitHub CI passed on Node 22 and 24 and built the container. A fresh installation of the packed CLI created a local draft. Codex loaded v0.2.0 from the published tag and Claude Code validated the plugin directory. [CI run](https://github.com/Shane-Neeley/inaturalist-agent/actions/runs/48718197875)
- A live authenticated submission requires an approved iNaturalist app and a genuine contribution the account holder intends to publish. Release checks used fixtures for these writes. The Windows credential path uses DPAPI and awaits a native Windows check.

## Field tools in v0.1.0

| Surface | Verification |
| --- | --- |
| API v2 | All eight tool paths made bounded live requests. Offline fixtures check empty pages, different grades and licenses, hidden media, taxon geoprivacy, incomplete credit, page units, failed requests, caching and shared rate limits. |
| Codex | Codex CLI 0.174 installed the marketplace in an isolated profile. Its app server listed eight MCP tools. |
| Claude Code | Claude Code 2.1.332 installed the plugin and connected to its stdio server. Strict directory validation passed. Both Codex and Claude Code then installed the public GitHub tag in fresh profiles and loaded all four skills. |
| OpenCode | OpenCode 1.2.27 connected to the MCP server and discovered all four skills. The v2 setup follows the linked host documentation. |
| Managed runtimes | A read-only, non-root Docker container used the official MCP client to look up Common Raven (taxon 8010). A bearer-authenticated HTTP service returned the bullfrog sound to the official client. CI builds the container and runs the package tests on Linux with Node 22 and 24. |
| Launch | The observation lookup returned sound 2175670. The 26.5-second film was decoded and its audio auditioned. YouTube served the public Short and its English caption track. The field desk's four examples and captioned player were exercised at desktop and phone widths. |

## Reproduce a field check

Run `npm ci --ignore-scripts && npm test`. With network access, run `node examples/compare-junes.mjs`. The December 10, 2026 snapshot counted 112 of 832 Oregon research-grade wild amphibian reports as bullfrogs in June 2024, and 61 of 715 in June 2025. Replaying it later can give different counts. [Saved source queries and retrieval times](assets/oregon-junes.json)

A second check used the Portland City Nature Challenge project (225341), April 25–28, 2025. One row per request was enough to read the full totals of 7,486 wild observations and 1,084 taxa. A single class's outing would need its own scope. On February 29, 2016 the Oregon wild research-grade bullfrog and CC0 sound queries both returned an empty page. The client returned successful zero-count responses.

[Continuous integration](https://github.com/Shane-Neeley/inaturalist-agent/actions/workflows/check.yml) · [Test fixtures](../test) · [Host setup](setup.md)
