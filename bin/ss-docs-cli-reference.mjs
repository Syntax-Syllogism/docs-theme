#!/usr/bin/env node

import { agentSetupUsage, installAgentSetup } from '@syntax-syllogism/agent-setup';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const usage = `Usage: ss-docs-cli-reference [options]

       ${agentSetupUsage('ss-docs-cli-reference')}

Generate a Markdown CLI reference from an oclif plugin.

  --root <dir>    Plugin root (default: current directory)
  --out <file>    Output file (default: docs/cli-reference.md)
  --title <text>  Page title (default: CLI reference)
  --check         Exit 1 if the output is out of date
  --version       Print version
  -h, --help      Show this help`;

async function main(argv) {
  if (argv[0] === 'agents' && argv[1] === 'install') {
    await installAgentSetup(
      'ss-docs-cli-reference',
      import.meta.url,
      'Build the oclif plugin, then run `ss-docs-cli-reference` from its root to write `docs/cli-reference.md`. Use `--check` to detect stale output.',
      argv.slice(2),
    );
    return;
  }
  const { values } = parseArgs({
    args: argv.includes('--version') ? ['--version'] : argv,
    options: {
      root: { type: 'string', default: process.cwd() },
      out: { type: 'string', default: 'docs/cli-reference.md' },
      title: { type: 'string', default: 'CLI reference' },
      check: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean' },
    },
  });
  if (values.version) {
    console.log(`ss-docs-cli-reference ${version}`);
  } else if (values.help) {
    console.log(usage);
  } else {
    const { generateCliReference } = await import('../src/cli-reference/index.mjs');
    const { outPath, changed } = await generateCliReference({
      pluginRoot: values.root,
      outPath: values.out,
      title: values.title,
      check: values.check,
    });
    if (values.check && changed) {
      console.error(`${outPath} is out of date. Run \`ss-docs-cli-reference\` and commit the result.`);
      process.exit(1);
    }
    console.log(values.check ? `${outPath} is up to date.` : `${changed ? 'Wrote' : 'Unchanged'} ${outPath}`);
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  console.error('Run ss-docs-cli-reference --help for usage.');
  process.exit(1);
}
