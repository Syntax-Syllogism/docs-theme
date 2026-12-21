import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { generateCliReference } from '../src/index.mjs';
import { buildCliReference } from '../src/cli-reference/index.mjs';
import { loadCommands, parseRepository } from '../src/cli-reference/load.mjs';
import { renderMarkdown, sourceLink } from '../src/cli-reference/render.mjs';
import { renderUsage } from '../src/cli-reference/usage.mjs';
import oclif from '@oclif/core';

const fixture = fileURLToPath(new URL('./fixtures/plugin', import.meta.url));
const bin = fileURLToPath(new URL('../bin/ss-docs-cli-reference.mjs', import.meta.url));
const page = await buildCliReference({ pluginRoot: fixture });

test('CLI supports help and version and formats parse errors without a stack', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'ss-cli-version-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const help = spawnSync(process.execPath, [bin, '--help'], { cwd, encoding: 'utf8', env });
  if (help.error?.code === 'EPERM') return t.skip('this environment blocks child processes');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--check/);
  assert.equal(help.stderr, '');

  for (const args of [['--version'], ['--version', '--bogus'], ['--bogus', '--version'], ['--version', '--root']]) {
    const version = spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', env });
    assert.equal(version.status, 0);
    assert.equal(version.stdout, `ss-docs-cli-reference ${pkg.version}\n`);
    assert.equal(version.stderr, '');
  }

  const invalid = spawnSync(process.execPath, [bin, '--bogus'], { cwd, encoding: 'utf8', env });
  assert.equal(invalid.status, 1);
  assert.doesNotMatch(invalid.stderr, /node:internal/);
  assert.match(invalid.stderr, /--help/);
});

test('lists visible commands only, with a linked index', () => {
  assert.match(page, /^\* \[`fx demo run`\]\(#fx-demo-run\)$/m);
  assert.doesNotMatch(page, /hidden/i);
  assert.match(page, /^tableOfContents:\n {2}maxHeadingLevel: 2$/m);
});

test('renders usage as one copyable line without a prompt', async () => {
  assert.match(page, /```bash\nfx demo run FILE -n <value> .*\n```/);
  const { config, commands } = await loadCommands({ pluginRoot: fixture });
  const expected = `fx ${new oclif.CommandHelp(commands[0], config, {}).defaultUsage()}`
    .replace('<%= command.id %>', 'demo run')
    .replace(/\s+/g, ' ');
  assert.deepEqual(renderUsage(commands[0], config), [expected]);
});

test('renders captioned, uncaptioned and object-form examples with joined continuations', () => {
  assert.match(page, /Captioned example:\n\n```bash\nfx demo run --name a --mode fast\n```/);
  assert.match(page, /```\n\n```bash\nfx demo run --name b\n```/);
  assert.match(page, /Object form:\n\n```bash\nfx demo run --name c\n```/);
});

test('renders flag headings for each variant', () => {
  assert.match(page, /^#### `-n, --name` `<value>` · required$/m);
  assert.match(page, /^#### `--mode` `<option>`$/m);
  assert.match(page, /^#### `--tag` `<value>\.\.\.`$/m);
  assert.match(page, /^#### `--\[no-\]color`$/m);
});

test('puts options and default on one line and orders flags like oclif', () => {
  assert.match(page, /Options: `fast` · `slow` · Default: `fast`/);
  const flags = page.slice(page.indexOf('### Flags'), page.indexOf('### Global flags'));
  const names = [...flags.matchAll(/^#### (.*)$/gm)].map((match) => match[1].split('`')[1]);
  assert.deepEqual(names, ['-n, --name', '--[no-]color', '--mode', '--same', '--tag']);
});

test('merges long descriptions without duplicating summaries and skips hidden flags', () => {
  assert.match(page, /Name to use\.\n\nLonger explanation of the name\./);
  assert.equal(page.match(/Same text\./g).length, 1);
  assert.doesNotMatch(page, /--secret/);
});

test('splits global flags out', () => {
  const globals = page.slice(page.indexOf('### Global flags'), page.indexOf('### Description'));
  assert.match(globals, /`--json`/);
  assert.doesNotMatch(page.slice(0, page.indexOf('### Global flags')), /`--json`/);
});

test('renders arguments, description without repeating the summary, and the source link', () => {
  assert.match(page, /### Arguments\n\n#### `file` · required\n\nFile to read\./);
  const description = page.slice(page.indexOf('### Description'), page.indexOf('### Examples'));
  assert.doesNotMatch(description, /Run the/);
  assert.match(description, /Second paragraph with `code` and a \| pipe\./);
  assert.match(
    page,
    /_See code: \[src\/commands\/demo\/run\.ts\]\(https:\/\/github\.com\/example\/fixture\/blob\/v1\.2\.3\/src\/commands\/demo\/run\.ts\)_/,
  );
});

test('escapes angle brackets in prose but not inside code', () => {
  assert.match(page, /^Run the \\<demo> thing\.$/m);
  assert.match(page, /Tags, e\.g\. \\<a>\./);
  assert.match(page, /`<value>`/);
});

test('renders aliases and hand-built metadata', () => {
  const md = renderMarkdown(
    {
      bin: 'sf',
      pluginName: '@x/tool',
      version: '1.0.0',
      commands: [{ id: 'tool:go', summary: 'Go.', aliases: ['tool:old'], flags: {}, args: {} }],
    },
    { usageOf: () => ['sf tool go'] },
  );
  assert.match(md, /### Aliases\n\n`sf tool old`/);
  assert.match(md, /Every tool command/);
});

test('generate writes the page and --check detects staleness', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'ss-cli-ref-'));
  cpSync(fixture, root, { recursive: true });
  mkdirSync(join(root, 'node_modules/@oclif'), { recursive: true });
  // A junction needs no Developer Mode or elevation on Windows; other platforms ignore the type.
  symlinkSync(
    dirname(createRequire(import.meta.url).resolve('@oclif/core/package.json')),
    join(root, 'node_modules/@oclif/core'),
    'junction',
  );
  const out = join(root, 'docs/cli-reference.md');
  assert.equal(existsSync(out), false);
  assert.equal((await generateCliReference({ pluginRoot: root })).changed, true);
  assert.equal(readFileSync(out, 'utf8'), page);
  assert.equal((await generateCliReference({ pluginRoot: root })).changed, false);

  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const run = (...args) => spawnSync(process.execPath, [bin, '--root', root, ...args], { encoding: 'utf8', env });
  const check = run('--check');
  if (check.error?.code === 'EPERM') return t.skip('this environment blocks child processes');
  assert.equal(check.status, 0);
  writeFileSync(out, `${page}stale\n`);
  const stale = run('--check');
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /out of date/);
  assert.equal(readFileSync(out, 'utf8'), `${page}stale\n`);
});

test('fails clearly when the plugin has no compiled commands', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ss-cli-ref-empty-'));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'empty', version: '0.0.0', oclif: { bin: 'e' } }));
  await assert.rejects(buildCliReference({ pluginRoot: root }), /yarn compile/);
});

// Optional: SS_PARITY_PLUGINS=/path/to/plugin:/other checks every README fragment lands on the page.
const words = (text) =>
  text
    .replace(/\\</g, '<')
    .split(/[\s=|,`·]+/)
    .filter(Boolean);

for (const root of (process.env.SS_PARITY_PLUGINS ?? '').split(':').filter(Boolean)) {
  test(`README parity: ${root}`, async () => {
    const readme = readFileSync(join(root, 'README.md'), 'utf8');
    const block = readme.split('<!-- commands -->')[1].split('<!-- commandsstop -->')[0];
    const generated = await buildCliReference({ pluginRoot: root });
    const sections = block.split(/^## /m).slice(1);
    const pageSections = generated.split(/^## /m).slice(1);
    assert.equal(pageSections.length, sections.length);
    const labels = /^(USAGE|ARGUMENTS|FLAGS|GLOBAL FLAGS|FLAG DESCRIPTIONS|DESCRIPTION|EXAMPLES|ALIASES)$/;
    for (const [index, readmeSection] of sections.entries()) {
      const have = new Set(words(pageSections[index]));
      const text = readmeSection
        .split('\n')
        .filter((line) => !labels.test(line.trim()) && line.trim() !== '```')
        .join('\n')
        .replace(/\[default: [^\]]*\]/g, '')
        .replace(/<options: [^>]*>/g, '')
        .replace(/\(required\)/g, '')
        .replace(/\\\n/g, ' ')
        .replace(/^\s*\$ /gm, '');
      const missing = words(text).filter((word) => !have.has(word) && !/^-{1,2}\w|^\[|^<value>$/.test(word));
      assert.deepEqual(missing, [], readmeSection.split('\n')[0]);
    }
  });
}

test('registers aliases once, on the aliased command only', async () => {
  const { commands } = await loadCommands({ pluginRoot: fixture });
  assert.deepEqual(
    commands.map((command) => command.id),
    ['demo:run', 'demo:zap'],
  );
  assert.equal(page.match(/^## /gm).length, 2);
  assert.match(page, /### Aliases\n\n`fx demo old`/);
  assert.doesNotMatch(page, /^## `fx demo old`/m);
});

test('prefixes custom usage with the bin and command id', () => {
  assert.match(page, /```bash\nfx demo zap \[FOO\]\n```/);
  assert.match(page, /```bash\nfx demo zap --other\n```/);
});

test('splits multi-command examples like oclif', () => {
  assert.match(page, /Two commands:\n\n```bash\nfx demo zap a\n```\n\n```bash\nfx demo zap b\n```/);
  assert.match(page, /Not a caption\n\n```bash\nfx demo zap c\n```/);
});

test('normalizes repository shapes and includes monorepo directory in source links', () => {
  const command = { relativePath: ['lib', 'commands', 'run.js'] };

  for (const [repository, expectedUrl, expectedDir] of [
    ['owner/repo', 'https://github.com/owner/repo', undefined],
    ['github:owner/repo', 'https://github.com/owner/repo', undefined],
    ['ssh://git@github.com/owner/repo.git', 'https://github.com/owner/repo', undefined],
    ['git+ssh://git@github.com/owner/repo.git', 'https://github.com/owner/repo', undefined],
    ['git@github.com:owner/repo.git', 'https://github.com/owner/repo', undefined],
    [
      { type: 'git', url: 'https://github.com/owner/repo.git', directory: 'packages/cli/' },
      'https://github.com/owner/repo',
      'packages/cli',
    ],
  ]) {
    const info = parseRepository(repository);
    assert.deepEqual(info, { repoUrl: expectedUrl, repoDirectory: expectedDir });
    const link = sourceLink({ command, ...info, version: '2.0.0' });
    const expectedPath = expectedDir ? `${expectedDir}/src/commands/run.ts` : 'src/commands/run.ts';
    assert.equal(link, `_See code: [${expectedPath}](${expectedUrl}/blob/v2.0.0/${expectedPath})_`);
  }

  for (const unresolvable of [
    'not a url',
    'file:///local/repo',
    'http://insecure.example/repo',
    'bitbucket:owner/repo',
    { url: 'invalid' },
  ]) {
    const info = parseRepository(unresolvable);
    assert.deepEqual(info, { repoUrl: undefined, repoDirectory: undefined });
    assert.equal(sourceLink({ command, ...info, version: '2.0.0' }), undefined);
  }

  assert.equal(sourceLink({ command, repoUrl: 'http://insecure.example/repo', version: '2.0.0' }), undefined);
});

test('quotes title and description as YAML scalars in frontmatter', () => {
  const md = renderMarkdown(
    {
      bin: 'fx',
      pluginName: '@x/tool',
      version: '1.0.0',
      commands: [{ id: 'go', summary: 'Go.', flags: {}, args: {} }],
    },
    {
      title: 'CLI: #1 "ref"',
      description: 'Commands: #all flags',
      usageOf: () => ['fx go'],
    },
  );
  assert.match(md, /^title: "CLI: #1 \\"ref\\""$/m);
  assert.match(md, /^description: "Commands: #all flags"$/m);
});
