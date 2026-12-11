import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const directory = process.argv[2];
const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));
const { command, args } = manifest.server.mcp_config;
const client = new Client({ name: 'bundle-check', version: '1.0.0' });
try {
  await client.connect(new StdioClientTransport({
    command, args: args.map(arg => arg.replace('${__dirname}', directory))
  }));
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(t => t.name).sort(), manifest.tools.map(t => t.name).sort());
  assert.ok(tools.every(t => t.annotations.readOnlyHint));
  const result = await client.callTool({
    name: 'prepare_contribution', arguments: { kind: 'comment', observation_id: 12, body: 'Local test draft.' }
  });
  assert.equal(result.structuredContent.web_url, 'https://www.inaturalist.org/observations/12');
  assert.equal(result.structuredContent.status, 'draft');
  console.log(`Verified ${manifest.name} ${manifest.version} and ${tools.length} tools from the extracted bundle.`);
} finally {
  await client.close();
}
