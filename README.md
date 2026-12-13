# iNaturalist Agent

Ask your agent for a field guide, a bioblitz recap, or a bullfrog you can legally put on bass. It looks up public iNaturalist records and brings back the observation, the date and the credit on the actual recording.

**[Try the field desk and watch the 26-second EPRS film](https://shane-neeley.github.io/inaturalist-agent/)** · [Add the five skills in Claude](https://claude.ai/plugins/id/5c2cebbd-cae7-4ac4-8d94-b7ff78c4a651%40anthropic-plugin-directory?via=directory) · [Install for your agent](docs/setup.md) · [Managed HTTP setup](docs/remote.md)

Install the [desktop MCP bundle](https://github.com/Shane-Neeley/inaturalist-agent/releases/download/v0.2.4/inaturalist-agent-0.2.4.mcpb), or add the five skills to your agent:

```sh
npx skills add Shane-Neeley/inaturalist-agent
```

Choose your agent and open a fresh chat. The skills can work from public pages or records you provide. The command installs the instructions. For direct API queries, [connect the MCP server](docs/setup.md) too.

**Try this without an account.** “We had 4 bullfrog observations in 80 amphibian reports in June and 6 in 150 in July. Did the bullfrogs have a better month? Write one sentence for the club newsletter.”

> We logged more bullfrog sightings in July, but their share of amphibian reports fell from 5% to 4%, so we can’t tell how the frogs themselves did.

[Browse the five skills](https://www.skills.sh/shane-neeley/inaturalist-agent) · [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.Shane-Neeley%2Finaturalist-agent/versions/latest) · [Glama listing](https://glama.ai/mcp/servers/Shane-Neeley/inaturalist-agent) · [VS Code and other install options](docs/setup.md#pick-an-install)

## A person decides what goes on iNaturalist

**Review every individual observation, identification, and comment.** Bring your own field evidence and make a choice you can explain. Your agent can read the discussion, organize a recording, or help phrase a question. Generic scripted comments and unreviewed machine-generated posts can get an account suspended. People send direct messages themselves. [iNaturalist’s machine-generated content policy](https://www.inaturalist.org/pages/machine_generated_content) · [Community Guidelines](https://www.inaturalist.org/pages/community+guidelines)

Already signed in? Ask “Read the discussion on my mushroom observation. Draft my answer from these field notes.” The plugin gives you the draft and its iNaturalist page. A browser-capable agent can fill the form in a tab you explicitly share. Review the exact item and submit it there. The local CLI also supports posting through an approved OAuth app. [Account setup, uploads, and comments](docs/contributing-observations.md)

## Give the frog an audition

With Node.js 22 or newer, try the public API from a terminal. No iNaturalist account or API key is needed.

```sh
git clone --branch v0.2.4 https://github.com/Shane-Neeley/inaturalist-agent.git
cd inaturalist-agent
node bin/inat.mjs get_observation '{"id":404005889}'
```

Look for sound `2175670`, contributed by **aleosha**, on a research-grade American bullfrog observation. The sound carries **CC0**. In the film you'll hear the original call, then what EPRS did with it. The two frogs in the picture came from a different observation. **Nell Cant** took that photo, under **CC BY 4.0**. [Field recording](https://www.inaturalist.org/observations/404005889) · [Photo](https://www.inaturalist.org/photos/161936314) · [Credits and edits](docs/credits.md) · [YouTube Short](https://www.youtube.com/shorts/mY2PWMVW340)

## Five things to try

| Ask your agent | What to check |
| --- | --- |
| “Make a pocket card for three owls recorded in Oregon in June 2025. Give me a date and a link for each. Skip nest locations.” | A [field guide](skills/inaturalist-field-guide/SKILL.md) might include a [Barred Owl](https://www.inaturalist.org/observations/342762230), a [Great Horned Owl](https://www.inaturalist.org/observations/294126120) and an [American Barn Owl](https://www.inaturalist.org/observations/293966995). |
| “What share of Oregon’s wild, research-grade amphibian reports were American bullfrogs in June 2024 and June 2025?” | The [field study](skills/inaturalist-field-study/SKILL.md) should give two fractions and [four sources](docs/assets/oregon-junes.json). The numbers can change as people add old records. |
| “Can we loop sound 2175670 on observation 404005889 for a paid record? Give me a liner note.” | The [media check](skills/inaturalist-media/SKILL.md) should credit the upload and verify the sound itself. The [frog photo](docs/credits.md) has a different license. |
| “Recap all of project 225341 for April 25–28, 2025. Include cultivated plants. How many reports and how many species? No names.” | The [project recap](skills/inaturalist-project-review/SKILL.md) should label the filters. Compare the [whole event and wild-only results](docs/verification.md#one-event-two-questions). |
| “I heard three croaks by the pond at dusk yesterday. I left the recorder in the car. Can I log it?” | A [private draft](skills/inaturalist-contribute/SKILL.md) uses your words, leaves the mystery animal unidentified and points you to **Add** in the web uploader. You decide whether to submit. |

## Sample a biodiversity hotspot

From a checkout of `main`, try `node bin/inat.mjs count_species '{"hotspot_sample":26,"hrank":"species","limit":5}'` to explore the Cape Floristic Region around Overberg, South Africa. Run `node bin/inat.mjs schema search_observations` to see all 49 map numbers from [Figure 4 of the Science Advances study](https://doi.org/10.1126/sciadv.aeg8389).

`search_observations`, `count_species`, `seasonality` and `find_media` accept `hotspot_sample` in place of `place_id`. We chose one [search rectangle](src/hotspot-samples.json) per region and checked each against [Liu et al., Data S5](https://pmc.ncbi.nlm.nih.gov/articles/PMC13860331/). The numbers identify regions and carry no priority order. Report results for the named sample area and cite the source query. Location uncertainty and uneven reporting limit what you can say about an individual record or the wider region.

## What runs where

- **Codex and Claude Code** have marketplace plugins that bundle five skills and MCP wiring. **OpenCode** uses the same MCP server and skill directories. [Installation commands](docs/setup.md)
- **CLI and JavaScript** share the API client. `node bin/inat.mjs tools` lists the tools. `node bin/inat.mjs schema find_media` prints the arguments. Import `createClient` from `./src/api.mjs` for a long-lived application with a shared queue and cache. [Consumer examples](docs/integrations.md)
- **Managed agents** can launch the non-root container over stdio or connect to an HTTPS endpoint you run with a secret header. [Remote deployment](docs/remote.md)

| Tools | Result |
| --- | --- |
| `resolve_taxa`, `resolve_places`, `resolve_projects` | Candidate names, IDs and source links for disambiguation |
| `search_observations`, `get_observation` | Dated, linked evidence cards and identification grade |
| `count_species`, `seasonality` | Taxa ranked by report count or observations grouped by calendar month |
| `find_media` | Photo or sound records, each with its own license and attribution when supplied |
| `get_observation_discussion` | Recent visible comments and identifications on one observation |
| `prepare_contribution` | A portable draft and the official web page for individual review |

MCP reads are anonymous and its draft tool works offline. Only the local account CLI supports authenticated submission. People own the observations and identifications they contribute. The plugin omits record coordinates, handles throttling, and preserves the difference between an empty search and an API error. Use observation exports or GBIF for large studies. iNaturalist's terms prohibit commercial AI training on its data. [Community guidance](https://www.inaturalist.org/pages/machine_generated_content) · [Geoprivacy](https://www.inaturalist.org/pages/geoprivacy) · [Terms](https://www.inaturalist.org/pages/terms)

Independent, community-built software. The MIT license covers the code and skills. Media keeps its own rights and credits. [Research and related projects](docs/field-notes.md) · [Verification](docs/verification.md) · [Contribute](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [License](LICENSE)
