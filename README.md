# iNaturalist Agent

Ask your agent for a field guide, a bioblitz recap, or a bullfrog you can legally put on bass. It looks up public iNaturalist records and brings back the observation, the date and the credit on the actual recording.

**[Try the field desk and watch the 26-second EPRS film](https://shane-neeley.github.io/inaturalist-agent/)** · [Install for your agent](docs/setup.md) · [Managed HTTP setup](docs/remote.md)

Install the [desktop MCP bundle](https://github.com/Shane-Neeley/inaturalist-agent/releases/download/v0.2.3/inaturalist-agent-0.2.3.mcpb), or add the five skills to your agent:

```sh
npx skills add Shane-Neeley/inaturalist-agent
```

[Browse the five skills](https://www.skills.sh/shane-neeley/inaturalist-agent) · [Official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.Shane-Neeley%2Finaturalist-agent/versions/latest) · [Glama listing](https://glama.ai/mcp/servers/Shane-Neeley/inaturalist-agent) · [VS Code and other install options](docs/setup.md#pick-an-install)

## A person decides what goes on iNaturalist

**Review every individual observation, identification, and comment.** Bring your own field evidence and make a choice you can explain. Your agent can read the discussion, organize a recording, or help phrase a question. Generic scripted comments and unreviewed machine-generated posts can get an account suspended. People send direct messages themselves. [iNaturalist’s machine-generated content policy](https://www.inaturalist.org/pages/machine_generated_content) · [Community Guidelines](https://www.inaturalist.org/pages/community+guidelines)

Already signed in? Ask “Read the discussion on my mushroom observation. Draft my answer from these field notes.” The plugin gives you the draft and its iNaturalist page. A browser-capable agent can fill the form in a tab you explicitly share. Review the exact item and submit it there. The local CLI also supports posting through an approved OAuth app. [Account setup, uploads, and comments](docs/contributing-observations.md)

## Give the frog an audition

With Node.js 22 or newer, try the public API from a terminal. No iNaturalist account or API key is needed.

```sh
git clone --branch v0.2.3 https://github.com/Shane-Neeley/inaturalist-agent.git
cd inaturalist-agent
node bin/inat.mjs get_observation '{"id":404005889}'
```

Look for sound `2175670`, contributed by **aleosha**, on a research-grade American bullfrog observation. The sound carries **CC0**. In the film you'll hear the original call, then what EPRS did with it. The two frogs in the picture came from a different observation. **Nell Cant** took that photo, under **CC BY 4.0**. [Field recording](https://www.inaturalist.org/observations/404005889) · [Photo](https://www.inaturalist.org/photos/161936314) · [Credits and edits](docs/credits.md) · [YouTube Short](https://www.youtube.com/shorts/mY2PWMVW340)

## Pick a job

| Ask your agent | What it does |
| --- | --- |
| “Give me three birds people recorded in Oregon in June. I'm taking a class outside.” | Resolves the region, finds dated examples and returns a [field guide](skills/inaturalist-field-guide/SKILL.md). |
| “Did people report more bullfrogs this June or just more amphibians?” | Compares matched windows, counts focal and comparison reports, and records the [denominator](skills/inaturalist-field-study/SKILL.md). |
| “Find a pond recording I can cut up for a song. The pond gets points for timing.” | Checks each sound's license and gives the editor a [source and audition workflow](skills/inaturalist-media/SKILL.md). |
| “Summarize our bioblitz. Keep student names out of the report.” | Resolves the event, counts taxa and observations separately, and prepares a [project recap](skills/inaturalist-project-review/SKILL.md). |
| “I recorded a frog. Help me upload it. I can personally vouch for ‘frog.’” | Prepares an observation from your original recording, date, and notes for [individual review](skills/inaturalist-contribute/SKILL.md). |

## What runs where

After installing the CLI, Claude Code users can install the bundled skills from inside a session:

```text
/plugin install inaturalist-agent --marketplace Shane-Neeley/inaturalist-agent
```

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
