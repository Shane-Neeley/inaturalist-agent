#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { callTool, toolDefinitions } from '../src/api.mjs';

const usage = `Usage: inat-agent tools
       inat-agent schema TOOL
       inat-agent TOOL '{"query":"raven"}'
       inat-agent TOOL -     Read a JSON object from stdin
       inat-agent account login|status|logout
       inat-agent draft comment|observation JSON_OR_DASH
       inat-agent draft show ID
       inat-agent draft edit ID JSON_OR_DASH
       inat-agent publish ID  Review and submit one item in a local terminal
       inat-agent mcp         Serve MCP on stdin/stdout
       inat-agent --version`;

function print(value) {
  process.stdout.write(JSON.stringify(value, null, 2) + '\n');
}

async function main([command, ...args]) {
  if (!command || command === '--help' || command === '-h') {
    console.log(usage);
    return;
  }
  if (command === '--version' && args.length === 0) {
    console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version);
    return;
  }
  if (command === 'account') {
    const { runAccountCommand } = await import('../src/account.mjs');
    print(await runAccountCommand(args));
    return;
  }
  if (command === 'draft' || command === 'publish') {
    const { runContributionCommand } = await import('../src/contributions.mjs');
    print(await runContributionCommand(command, args));
    return;
  }
  if (command === 'mcp' && args.length === 0) {
    const { startStdio } = await import('../src/mcp.mjs');
    startStdio();
    return;
  }
  if (command === 'tools' && args.length === 0) {
    print(toolDefinitions.map(({ name, description }) => ({ name, description })));
    return;
  }
  if (command === 'schema' && args.length === 1) {
    const tool = toolDefinitions.find(({ name }) => name === args[0]);
    if (!tool) throw new Error('Unknown tool. Run inat-agent tools for the list.');
    print(tool.inputSchema);
    return;
  }
  if (!toolDefinitions.some(({ name }) => name === command) || args.length > 1) {
    throw new Error(usage);
  }
  const raw = args[0] === '-' ? readFileSync(0, 'utf8') : (args[0] ?? '{}');
  const input = JSON.parse(raw);
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Supply tool arguments as a JSON object.');
  }
  print(await callTool(command, input));
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
