# Run MCP for a managed agent

If your runner can start a subprocess, use the [stdio setup](setup.md). For a cloud agent that accepts an MCP URL and a secret header, run the same tools over Streamable HTTP. The endpoint serves one trusted deployment or team. Each connection uses the same upstream budget.

For individual contributions the server offers `get_observation_discussion` and `prepare_contribution`. Return the draft to the observer, who can finish on the official site or use an OAuth-configured local CLI. The HTTP bearer secret authenticates the MCP client only. Keep user sessions, original files, and precise locations on the observer’s machine. [Contribution workflow](contributing-observations.md)

## Start locally

From a checkout with Node 22 or newer and `npm ci --ignore-scripts` installed, run:

```sh
export INAT_MCP_TOKEN="$(openssl rand -hex 32)"
node bin/remote.mjs
```

Connect the client to `http://127.0.0.1:8080/mcp`. Set its `Authorization` header to `Bearer ` followed by the value of `INAT_MCP_TOKEN`. Keep the secret in the client's secret store. Call `tools/list`, then `get_observation` with `{"id":404005889}`. The result includes an observation link and the sound's own license.

## Deploy the container

1. Build the repository's Dockerfile. Set the command override to `node` and arguments to `/opt/inat/bin/remote.mjs`. The image runs as the `node` user.
2. Give the service one replica behind your platform's HTTPS ingress. Set `INAT_BIND=0.0.0.0`, `PORT` to the container port and `INAT_PUBLIC_ORIGIN` to the exact external origin, for example `https://wildlife.example.org`. Preserve the incoming `Host` header. Inject a random `INAT_MCP_TOKEN` as a runtime secret.
3. Restrict ingress to your agent or trusted gateway. For outbound calls, allow HTTPS to `api.inaturalist.org`. Keep media retrieval in the consuming workflow. This service returns metadata and links.
4. Point your managed agent at `https://wildlife.example.org/mcp` with the same bearer secret. Check a request without it receives 401 and an authorized tools list contains `find_media`. Rotate the secret on both sides. For clients that require OAuth discovery, put an OAuth-capable gateway in front and let it supply the backend secret.

The CLI and stdio need no incoming port. HTTP requires the token even on loopback. Each process has its own cache, request queue and daily budget. If you run multiple replicas, restart frequently or share an egress IP with other consumers, enforce a shared rate and daily limit at the gateway. Keep observation data out of commercial model-training pipelines. [iNaturalist API practices](https://www.inaturalist.org/pages/api+recommended+practices) · [Terms](https://www.inaturalist.org/pages/terms)
