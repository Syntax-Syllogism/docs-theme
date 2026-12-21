import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

import { llmsTxtHooks } from '../src/llms-txt/index.mjs';
import { renderLlmsTxt } from '../src/llms-txt/render.mjs';
import { storeKey } from '../src/llms-txt/state.mjs';

const exec = promisify(execFile);
const link = (label, href) => ({ type: 'link', label, href });
const group = (label, ...entries) => ({ type: 'group', label, entries });

test('renders the automatic Docs group with page frontmatter', () => {
  const options = {
    title: 'Example Docs',
    sidebar: [group('docs', link('Start', '/docs/'), link('Install', '/docs/setup/'))],
    pages: new Map([
      ['/docs', { title: 'Home', description: 'An overview.' }],
      ['/docs/setup', { title: 'Setup' }],
    ]),
  };
  const expected = [
    '# Example Docs',
    '',
    '## Docs',
    '',
    '- [Home](/docs/): An overview.',
    '- [Setup](/docs/setup/)',
    '',
  ].join('\n');

  assert.equal(renderLlmsTxt(options), expected);
  assert.equal(renderLlmsTxt(options), expected);
});

test('renders loose links first, flattens nested groups, and drops duplicates and empty groups', () => {
  const output = renderLlmsTxt({
    title: 'Example Docs',
    summary: 'Example summary.',
    intro: 'Read this first.',
    site: 'https://example.com',
    sidebar: [
      group(
        'Guides',
        link('Repeat home', '/docs/'),
        group('Details', link('Menu title', '/docs/setup'), link('External', 'https://other.example/docs/setup')),
      ),
      link('Home', '/docs/'),
      link('Project', 'https://github.com/example/project'),
      group('All duplicates', link('Repeat setup', '/docs/setup')),
      group('Empty'),
    ],
    pages: new Map([['/docs/setup', { title: 'Setup [Advanced]', description: 'Install the tool.' }]]),
  });

  assert.equal(
    output,
    [
      '# Example Docs',
      '',
      '> Example summary.',
      '',
      'Read this first.',
      '',
      '## Docs',
      '',
      '- [Home](https://example.com/docs/)',
      '- [Project](https://github.com/example/project)',
      '',
      '## Guides',
      '',
      '- [Setup \\[Advanced\\]](https://example.com/docs/setup): Install the tool.',
      '- [External](https://other.example/docs/setup)',
      '',
    ].join('\n'),
  );
});

test('warns and clears build state when no Starlight pages render', async () => {
  const hooks = llmsTxtHooks({ title: 'Example Docs' });
  const warnings = [];
  hooks['astro:build:start']();
  await hooks['astro:build:done']({ logger: { warn: (message) => warnings.push(message) } });

  assert.deepEqual(warnings, ['llms.txt skipped: no Starlight pages rendered']);
  assert.equal(globalThis[storeKey], undefined);
});

test('warns once for indexed pages missing descriptions and reports the link count', async (t) => {
  const outDir = await mkdtemp(join(tmpdir(), 'llms-txt-'));
  t.after(() => rm(outDir, { recursive: true, force: true }));
  const warnings = [];
  const messages = [];
  const hooks = llmsTxtHooks({ title: 'Example Docs' });
  hooks['astro:build:start']();
  const store = globalThis[storeKey];
  store.sidebar = [link('Install', '/setup/'), link('Help', '/help/')];
  store.pages.set('/setup', { id: 'setup', title: 'Setup' });
  store.pages.set('/help', { id: 'help', title: 'Help' });
  await hooks['astro:build:done']({
    dir: pathToFileURL(outDir + sep),
    logger: {
      warn: (message) => warnings.push(message),
      info: (message) => messages.push(message),
    },
  });

  assert.deepEqual(warnings, ['llms.txt pages without a description: setup, help']);
  assert.deepEqual(messages, ['Wrote llms.txt with 2 links']);
  assert.equal(globalThis[storeKey], undefined);
});

const fixture = new URL('./fixtures/llms-site/', import.meta.url);
const astroBin = fileURLToPath(new URL('./bin/astro.mjs', import.meta.resolve('astro/package.json')));

for (const mode of ['automatic', 'explicit', 'disabled']) {
  test(`builds a fixture site with llms.txt mode ${mode}`, async (t) => {
    const root = await mkdtemp(fileURLToPath(new URL('../.llms-site-', import.meta.url)));
    t.after(() => rm(root, { recursive: true, force: true }));
    await cp(fixture, root, { recursive: true });

    // Like a real tool repo: the Astro project in `docs-site/` reads `../docs`.
    const site = join(root, 'docs-site');
    await exec(process.execPath, [astroBin, 'build'], {
      cwd: site,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', LLMS_FIXTURE_MODE: mode },
    });
    const outputPath = join(site, 'dist', 'llms.txt');
    if (mode === 'disabled') {
      await assert.rejects(readFile(outputPath), { code: 'ENOENT' });
      return;
    }

    const output = await readFile(outputPath, 'utf8');
    const html = await readFile(join(site, 'dist', 'index.html'), 'utf8');
    const sidebar = html.match(/<nav\b[^>]*aria-label="Main"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(sidebar, 'expected the rendered Main navigation');
    const sidebarPaths = [...sidebar.matchAll(/<a\b[^>]*href="([^"]+)"/g)]
      .map(([, href]) => href)
      .filter((href) => href.startsWith('/'));
    const entries = [...output.matchAll(/^- \[([^\]]+)\]\(([^)]+)\)(?:: (.+))?$/gm)];
    const links = entries.map(([, , href]) => new URL(href, 'https://example.com').pathname);
    assert.deepEqual(links, sidebarPaths);
    const pages = [
      ['Home', 'An overview of the example.'],
      ['Reference', 'The complete reference.'],
      ['Setup', undefined],
    ];
    if (mode === 'automatic') {
      pages.push(['FAQ', 'Common questions.'], ['Guides overview', 'Overview of guides.']);
    }
    assert.deepEqual(entries.map(([, title, , description]) => [title, description]).sort(), pages.sort());
    if (mode === 'automatic') {
      // Flat: the default sidebar must not nest pages under `..` > `docs`.
      assert.doesNotMatch(sidebar, />\s*\.\.\s*</);
      assert.deepEqual(output.match(/^## .+$/gm), ['## Docs', '## guides']);
      assert.match(output, /^# Example Docs\n\n## Docs\n\n- \[Setup\]\(https:\/\/example\.com/);

      // TD-001: remarkRelativeMdLinks rewrites relative .md and nested README.md links on Astro 7.
      assert.match(html, /href="\/example\/docs\/setup\/"/);
      assert.match(html, /href="\/example\/docs\/guides\/#top"/);
      assert.doesNotMatch(html, /href="(?!https:\/\/github\.com\/)[^"]*\.md(?:[#?][^"]*)?"/);
      const guidesHtml = await readFile(join(site, 'dist', 'guides', 'index.html'), 'utf8');
      assert.match(guidesHtml, /href="\/example\/docs\/guides\/faq\/"/);
      assert.match(guidesHtml, /href="\/example\/docs\/"/);

      // TD-002: edit link resolves cleanly to the release branch docs file.
      assert.match(html, /href="https:\/\/github\.com\/Syntax-Syllogism\/example\/edit\/release\/docs\/README\.md"/);

      // TD-012: favicon is emitted into dist/ without creating files in public/.
      const emittedFavicon = await readFile(join(site, 'dist', 'ss-wordmark.svg'));
      const sourceFavicon = readFileSync(new URL('../src/wordmark-dark.svg', import.meta.url));
      assert.deepEqual(emittedFavicon, sourceFavicon);
      assert.equal(existsSync(join(site, 'public')), false);

      // TD-013: footer copyright year is computed at build time.
      assert.match(html, new RegExp(`© ${new Date().getFullYear()} Syntax &amp; Syllogism`));
    } else {
      assert.match(output, /^# Example Docs\n\n> Example summary\.\n\nRead this first\.\n\n## Docs\n/);
      assert.match(output, /## Guides\n\n- \[Reference\]\(\/example\/docs\/reference\)/);
    }
  });
}
