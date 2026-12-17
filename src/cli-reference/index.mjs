import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { loadCommands } from './load.mjs';
import { renderMarkdown } from './render.mjs';

export const buildCliReference = async ({ pluginRoot = process.cwd(), title, description } = {}) => {
  const data = await loadCommands({ pluginRoot });
  if (!data.commands.length) {
    throw new Error(`No commands found in ${resolve(pluginRoot)}. Run \`yarn compile\` first.`);
  }
  return renderMarkdown(data, { title, description });
};

export const generateCliReference = async ({
  pluginRoot = process.cwd(),
  outPath = 'docs/cli-reference.md',
  title = 'CLI reference',
  description,
  check = false,
} = {}) => {
  const markdown = await buildCliReference({ pluginRoot, title, description });
  const target = resolve(pluginRoot, outPath);
  const current = existsSync(target) ? readFileSync(target, 'utf8') : undefined;
  const changed = current !== markdown;
  if (changed && !check) {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, markdown);
  }
  return { outPath: target, changed };
};
