import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { toolDefinitions } from '../src/api.mjs';

const cli = fileURLToPath(new URL('../bin/inat.mjs', import.meta.url));
const args = { query: 'Corvus corax', limit: 1 };
const fixture = {
  total_results: 1,
  page: 1,
  per_page: 1,
  results: [{ id: 8010, name: 'Corvus corax', rank: 'species', preferred_common_name: 'Common Raven' }]
};
// Replace the upstream transport only in the child. Both tests use the shipping entry point.
const preload = 'data:text/javascript,' + encodeURIComponent(`
  globalThis.fetch = async url => {
    const request = new URL(url);
    if (request.origin !== 'https://api.inaturalist.org' || request.pathname !== '/v2/taxa') {
      throw new Error('Unexpected fixture request');
    }
    return Response.json(${JSON.stringify(fixture)});
  };
`);

function runCli(argv, input) {
  return spawnSync(process.execPath, ['--import', preload, cli, ...argv], { input, encoding: 'utf8' });
}

test('CLI accepts piped input, prints a result and returns a nonzero status on invalid input', () => {
  const ok = runCli(['resolve_taxa', '-'], JSON.stringify(args));
  assert.equal(ok.status, 0, ok.stderr);
  const { results } = JSON.parse(ok.stdout);
  assert.equal(results[0].scientific_name, 'Corvus corax');
  assert.equal(results[0].url, 'https://www.inaturalist.org/taxa/8010');

  for (const bad of [['resolve_taxa', '[1]'], ['resolve_taxa', '{'], ['get_observation', '{"id":-1}'], ['bogus']]) {
    const rejected = runCli(bad);
    assert.notEqual(rejected.status, 0);
    assert.equal(rejected.stdout, '');
    assert.ok(rejected.stderr.trim());
  }
});

test('official SDK connects over stdio, lists the CLI schemas and calls a real handler', async () => {
  const client = new Client({ name: 'inaturalist-acceptance', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: process.execPath, args: ['--import', preload, cli, 'mcp'] });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(t => t.name).sort(), toolDefinitions.map(t => t.name).sort());
    assert.ok(tools.every(t => t.annotations.readOnlyHint && t.inputSchema.additionalProperties === false));
    const schema = runCli(['schema', 'resolve_taxa']);
    assert.equal(schema.status, 0, schema.stderr);
    const listed = tools.find(tool => tool.name === 'resolve_taxa').inputSchema;
    assert.deepEqual(listed.properties, JSON.parse(schema.stdout).properties);
    const result = await client.callTool({ name: 'resolve_taxa', arguments: args });
    assert.ok(!result.isError);
    assert.equal(result.structuredContent.results[0].scientific_name, 'Corvus corax');
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
    const invalid = await client.callTool({ name: 'get_observation', arguments: { id: -1 } });
    assert.equal(invalid.isError, true);
  } finally {
    await client.close();
  }
});
