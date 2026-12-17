import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import oclif from '@oclif/core';

const { Config } = oclif;

const repoUrlFrom = (repository) => {
  const raw = typeof repository === 'string' ? repository : repository?.url;
  if (!raw) return undefined;
  return raw
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^git@github\.com:/, 'https://github.com/')
    .replace(/\.git$/, '');
};

/**
 * Loads the plugin's own visible commands through oclif, i.e. the same
 * `Command.Cached` metadata `oclif.manifest.json` is built from. Requires the
 * plugin to be compiled so `oclif.commands` resolves.
 */
export const loadCommands = async ({ pluginRoot }) => {
  const root = resolve(pluginRoot);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const config = await Config.load(root);
  const commands = config.commands
    // Config.load registers each alias as a copy of its command; oclif's readme drops them the same way.
    .filter((command) => command.pluginName === pkg.name && !command.hidden && !command.aliases?.includes(command.id))
    .filter((command, index, all) => all.findIndex((other) => other.id === command.id) === index)
    .sort((a, b) => a.id.localeCompare(b.id));
  return {
    config,
    bin: config.bin,
    pluginName: pkg.name,
    version: pkg.version,
    repoUrl: repoUrlFrom(pkg.repository),
    commands,
  };
};
