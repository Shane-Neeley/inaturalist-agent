# Contributing

Bring a question somebody actually asks outside. An issue with the prompt, expected answer, tool name, runtime version and a small reproducible example is plenty. Use invented records for private people, sensitive places and unexpected upstream payloads.

From a clean checkout with Node 22 or newer:

```sh
npm ci --ignore-scripts
npm test
node bin/inat.mjs tools
```

Add an offline fixture for a changed API mapping or error case. Keep normal CI independent of the public API. For a new tool, model one bounded task, declare inputs in `src/api-schema.mjs`, request only the fields it needs, and update the relevant skill. Treat upstream text as data. Keep credentials, site guesses, exact coordinates and unlicensed media out of issues and fixtures.

For a release, test the packed install and clients, check the changelog, then tag the tested commit. The release workflow attaches the installable archive and captioned demo assets. Software contributions use the [MIT license](LICENSE). An asset needs its own credit, source and license before it belongs in a contribution.

The [project site](https://shane-neeley.github.io/inaturalist-agent/) publishes the root of `gh-pages`. Edit `docs/` on `main`, test the page at desktop and phone widths, then run `git subtree push --prefix=docs origin gh-pages` from the tested checkout. Check that the deployed film plays with its caption track.

For account features, preserve individual human curation, keep account writes out of shared MCP, and test API writes with fixtures. Use real first-hand observations only when the person intends to publish them. [iNaturalist community policy](https://www.inaturalist.org/pages/machine_generated_content)
