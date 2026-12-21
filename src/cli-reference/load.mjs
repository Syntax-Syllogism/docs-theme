import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import oclif from '@oclif/core';

const { Config } = oclif;

export const parseRepository = (repository) => {
  const raw = (typeof repository === 'string' ? repository : repository?.url)?.trim();
  if (!raw) return { repoUrl: undefined, repoDirectory: undefined };

  let normalized = raw
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^ssh:\/\/git@github\.com[:/]/, 'https://github.com/')
    .replace(/^git@github\.com:/, 'https://github.com/')
    .replace(/^github:/, 'https://github.com/');

  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(normalized)) {
    normalized = `https://github.com/${normalized}`;
  }

  normalized = normalized.replace(/\.git$/, '').replace(/\/+$/, '');

  let repoUrl;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:' && parsed.hostname) {
      repoUrl = normalized;
    }
  } catch {
    repoUrl = undefined;
  }

  const rawDirectory =
    typeof repository === 'object' && typeof repository?.directory === 'string'
      ? repository.directory
          .trim()
          .replaceAll('\\', '/')
          .replace(/^\.\//, '')
          .replace(/^\/+|\/+$/g, '')
      : '';

  return {
    repoUrl,
    repoDirectory: repoUrl && rawDirectory ? rawDirectory : undefined,
  };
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
  const { repoUrl, repoDirectory } = parseRepository(pkg.repository);
  return {
    config,
    bin: config.bin,
    pluginName: pkg.name,
    version: pkg.version,
    repoUrl,
    repoDirectory,
    commands,
  };
};
