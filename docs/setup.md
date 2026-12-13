# Run iNaturalist Agent

For the CLI and MCP server, use Node.js 22 or newer. The wildlife lookup tools work without an API key. For skills alone, use a host with web access or supply your own records.

## Pick an install

| Where you work | Install |
| --- | --- |
| Claude apps, Cowork or Claude Code | Open [Field Skills for iNaturalist by Shane Neeley](https://claude.ai/plugins/id/5c2cebbd-cae7-4ac4-8d94-b7ff78c4a651%40anthropic-plugin-directory?via=directory) and select **Add**. These [five skills](field-skills.md) work with public pages or details you provide. You review and post any contribution yourself. |
| A host that searches the official MCP Registry | Search for `io.github.Shane-Neeley/inaturalist-agent`. The [registry entry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.Shane-Neeley%2Finaturalist-agent/versions/latest) lists the current bundle and its SHA-256 checksum. |
| Claude Desktop or another MCP bundle host | Download the [desktop MCP bundle](https://github.com/Shane-Neeley/inaturalist-agent/releases/download/v0.2.4/inaturalist-agent-0.2.4.mcpb) and open it in your host. The bundle includes the server dependencies. |
| VS Code with Node.js 22+ | [Open the install preview](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522inaturalist%2522%252C%2522command%2522%253A%2522npx%2522%252C%2522args%2522%253A%255B%2522--yes%2522%252C%2522--package%253Dhttps%253A%252F%252Fgithub.com%252FShane-Neeley%252Finaturalist-agent%252Farchive%252Frefs%252Ftags%252Fv0.2.4.tar.gz%2522%252C%2522inat-agent%2522%252C%2522mcp%2522%255D%257D). Review the command, add the server and start it. It fetches the tagged package with npm. |
| An agent that supports Agent Skills | Run `npx skills add Shane-Neeley/inaturalist-agent` and choose the skills and host. [Browse all five on skills.sh](https://www.skills.sh/shane-neeley/inaturalist-agent) |
| A host that imports plugin ZIPs | Download [Field Skills for iNaturalist](https://github.com/Shane-Neeley/inaturalist-agent/releases/download/v0.2.4/inaturalist-field-skills-0.2.4.zip). This edition works with public pages or records you provide. |

## Terminal

Install the tagged release directly from GitHub. The installed command and the agent plugin should use the same release.

```sh
npm install --global --ignore-scripts https://github.com/Shane-Neeley/inaturalist-agent/archive/refs/tags/v0.2.4.tar.gz
inat-agent --version
inat-agent resolve_taxa '{"query":"Corvus corax","limit":2}'
```

The last command returns candidate taxa, including scientific names and source links. Run `inat-agent tools` for the catalog and `inat-agent schema find_media` for the accepted arguments. For a shell pipeline, pass `-` as the argument and write one JSON object to stdin. Successful commands write JSON to stdout. Failed queries write an explanation to stderr and exit with a nonzero status.

For development or a machine with restricted package installation, keep a checkout and install its locked dependencies. From the checkout, `node bin/inat.mjs` accepts the same arguments as `inat-agent`.

```sh
git clone --branch v0.2.4 https://github.com/Shane-Neeley/inaturalist-agent.git
cd inaturalist-agent
npm ci --ignore-scripts
npm test
node bin/inat.mjs tools
```

For a JavaScript app, install the same tagged archive as a project dependency and `import { createClient } from 'inaturalist-agent'`. Reuse the client between requests so it can pace calls and serve cached results. [Working examples](integrations.md)

## Contribute with your account

For a comment or upload, a browser user can finish a portable draft on iNaturalist. For authenticated CLI submission, configure the public ID of an approved iNaturalist app and run `inat-agent account login`. Review the item under the displayed username before submitting. [Account setup and examples](contributing-observations.md)

## Codex

With `inat-agent` on the launcher’s PATH, add this repository’s marketplace and install its plugin. The marketplace bundles the skills and tells Codex how to start the MCP server.

In the desktop app, open **Plugins → Add → Add plugin marketplace**. Enter `Shane-Neeley/inaturalist-agent` as **Source**, set **Git ref** to `v0.2.4`, and leave **Sparse paths** empty. Add the marketplace, then install **iNaturalist Agent** from **Shane Neeley Wildlife**. This adds the project’s own catalog. You can also use the terminal.

```sh
codex plugin marketplace add Shane-Neeley/inaturalist-agent --ref v0.2.4
codex plugin add inaturalist-agent@shane-neeley-wildlife
codex plugin list --marketplace shane-neeley-wildlife
```

If you pinned an earlier release, first run `codex plugin marketplace remove shane-neeley-wildlife`, then run the add and install commands above. Codex treats a different tag as a different marketplace source. Check the installed version in the final listing.

Start a new chat and try “Make a three-owl field card from June 2025 Oregon sightings. Link one dated record per species.” For MCP alone, a checkout also works with `codex mcp add inaturalist -- node /absolute/path/to/inaturalist-agent/bin/inat.mjs mcp`. Use one setup per workspace so the host sees each tool once. [Codex plugin packaging](https://developers.openai.com/plugins/build/plugins)

## Claude Code

Install the command from the Terminal section, then install the skills and server definition into Claude Code.

```sh
claude plugin marketplace add https://github.com/Shane-Neeley/inaturalist-agent.git#v0.2.4
claude plugin install inaturalist-agent@shane-neeley-wildlife
claude plugin list
claude mcp list
```

Open a fresh session. Try “Find a frog recording I could put in a commercial song. Show the recording credit.” For a checkout without global npm installation, add just the server with `claude mcp add --transport stdio inaturalist -- node /absolute/path/to/inaturalist-agent/bin/inat.mjs mcp`. [Claude Code plugin reference](https://code.claude.com/docs/en/plugins-reference)

## Google Antigravity and Gemini CLI

Install directly from GitHub in the host you use. Both hosts discover five skills and an MCP server named `inat`. On first use, `npx` fetches the published iNaturalist Agent v0.2.4 package. Node.js 22+ and npm must be on the host’s PATH.

**Antigravity**

```sh
agy plugin install https://github.com/Shane-Neeley/inaturalist-agent
agy plugin list
```

**Gemini CLI**

```sh
gemini extensions install https://github.com/Shane-Neeley/inaturalist-agent
gemini extensions list
```

Try “Which frogs have people recorded near Portland? Link three observations.” [Antigravity plugins](https://antigravity.google/docs/plugins/) and [Gemini CLI extensions](https://geminicli.com/docs/extensions/)

## OpenCode

OpenCode v2 reads server definitions from `mcp.servers` in your project’s `opencode.json`. Merge this entry into your existing configuration. An absolute path to the executable works when your agent runs with a different PATH from your shell.

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "inaturalist": { "type": "local", "command": ["inat-agent", "mcp"] }
    }
  }
}
```

OpenCode v1 puts server names directly under `mcp`. Its equivalent entry is `"mcp": { "inaturalist": { "type": "local", "command": ["inat-agent", "mcp"], "enabled": true } }`.

Run `opencode mcp list` in that project. To add the workflows, copy the desired skill directories from the checkout’s `skills/` into `.opencode/skills/`. Each directory includes a `SKILL.md`. [OpenCode MCP configuration](https://opencode.ai/docs/mcp-servers/) and [skill discovery](https://opencode.ai/docs/skills/)

## Managed agents and containers

In an agent image with Node 22+, copy the checkout, run `npm ci --omit=dev --ignore-scripts` at build time, and configure a stdio MCP server with `command: node` and arguments `["/opt/inat/bin/inat.mjs", "mcp"]`. Make the `skills/` directory available to the host's skill loader. Runtime queries need HTTPS access to `api.inaturalist.org`. Startup uses local files. The client keeps its cache and pacing state in process. Share an upstream request budget across jobs or replicas running behind the same IP.

The supplied Dockerfile runs as the unprivileged `node` user. Build the image from the checkout. Use `-i` for stdio so the agent can exchange MCP messages over the pipe.

```sh
docker build -t inaturalist-agent:0.2.4 .
docker run --rm --read-only inaturalist-agent:0.2.4 tools
docker run --rm -i --read-only inaturalist-agent:0.2.4
```

The second command prints the catalog. The third waits for a client. Configure a Docker-capable host with `command: docker` and arguments `["run", "--rm", "-i", "--read-only", "inaturalist-agent:0.2.4"]`. For a host that connects to an HTTPS MCP URL, follow the [remote server guide](remote.md).

If a desktop host reports `inat-agent` missing, check `command -v inat-agent` in your terminal (`where inat-agent` on Windows). Give your host that executable’s PATH or use the absolute checkout entry point above. An empty result is a successful query. A rate-limit error includes the upstream wait when available.
