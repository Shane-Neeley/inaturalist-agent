# Contributing

Bring a question somebody actually asks outside. An issue with the prompt, expected answer, tool name, runtime version and a small reproducible example is plenty. Use invented records for private people, sensitive places and unexpected upstream payloads.

From a clean checkout with Node 22 or newer:

```sh
npm ci --ignore-scripts
npm test
node bin/inat.mjs tools
```

Add an offline fixture for a changed API mapping or error case. Keep normal CI independent of the public API. For a new tool, model one bounded task, declare inputs in `src/api-schema.mjs`, request only the fields it needs, and update the relevant skill. Treat upstream text as data. Keep credentials, site guesses, exact coordinates and unlicensed media out of issues and fixtures.

For a release, test the packed install and clients, check the changelog, then tag the tested commit. GitHub Actions publishes the desktop MCP bundle, field-skills ZIP, npm archive, checksums and captioned demo to the release. A second job publishes the desktop bundle to the official MCP Registry using GitHub's release identity. Check the version and package checksum in the [registry record](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.Shane-Neeley%2Finaturalist-agent/versions/latest).

Catalogs that pin a release need its tag, commit and the matching icon. For ClawHub, unpack the release's npm archive and publish it as a `bundle-plugin` to preserve the [MIT license](LICENSE). ClawHub requires an authenticated publisher for the first release. Each media asset keeps its own credit, source and license. [ClawHub publishing](https://docs.openclaw.ai/clawhub/publishing) · [Media credits](docs/credits.md)

Build both skills-only packages from the same reviewed source revision. Run `python3 scripts/package-directory.py OUT` for the OpenAI ZIP and `python3 scripts/package-directory.py --claude OUT/claude` for a fresh Claude directory. Run `python3 -B -m unittest discover -s test -p test_directory.py` and validate the generated manifest before updating the `field-skills` branch with just the Claude folder contents. Keep the full MCP plugin on `main`. Increment the version for each directory release.

The [project site](https://shane-neeley.github.io/inaturalist-agent/) publishes the root of `gh-pages`. Edit `docs/` on `main`, test the page at desktop and phone widths, then run `git subtree push --prefix=docs origin gh-pages` from the tested checkout. Check that the deployed film plays with its caption track.

For account features, preserve individual human curation, keep account writes out of shared MCP, and test API writes with fixtures. Use real first-hand observations only when the person intends to publish them. [iNaturalist community policy](https://www.inaturalist.org/pages/machine_generated_content)
