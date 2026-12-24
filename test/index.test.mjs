import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import {
  editLinkBaseUrl,
  sidebarDirectory,
  docsGlobLoader,
  generateDocsId,
  normalizeDocsBase,
  remarkRelativeMdLinks,
  starlightPreset,
} from '../src/index.mjs';

const makeFile = (docsRoot, relativePath = 'guides/intro.md') => ({
  path: path.join(docsRoot, relativePath),
});

test('rewrites relative Markdown links and preserves queries and anchors', async () => {
  const docsRoot = await mkdtemp(path.join(os.tmpdir(), 'docs-theme-'));
  try {
    const tree = {
      type: 'root',
      children: [
        { type: 'link', url: '../cli.md#org-mode' },
        { type: 'link', url: '../README.md' },
        { type: 'link', url: 'setup.MD?x=1' },
        { type: 'definition', identifier: 'guide-link', url: '../cli.md' },
      ],
    };

    remarkRelativeMdLinks({ base: '/flow-delta/docs', docsRoot })(tree, makeFile(docsRoot));

    assert.deepEqual(
      tree.children.map(({ url }) => url),
      [
        '/flow-delta/docs/cli/#org-mode',
        '/flow-delta/docs/',
        '/flow-delta/docs/guides/setup/?x=1',
        '/flow-delta/docs/cli/',
      ],
    );
  } finally {
    await rm(docsRoot, { recursive: true, force: true });
  }
});

test('leaves external, out-of-root, absolute, and image links untouched', async () => {
  const docsRoot = await mkdtemp(path.join(os.tmpdir(), 'docs-theme-'));
  try {
    const tree = {
      type: 'root',
      children: [
        { type: 'link', url: 'https://example.com/docs.md' },
        { type: 'link', url: '../../package.json' },
        { type: 'link', url: '/already/a/route' },
        { type: 'link', url: '#section' },
        { type: 'image', url: '../images/logo.svg' },
      ],
    };

    remarkRelativeMdLinks({ base: '/docs', docsRoot })(tree, makeFile(docsRoot));

    assert.deepEqual(
      tree.children.map(({ url }) => url),
      ['https://example.com/docs.md', '../../package.json', '/already/a/route', '#section', '../images/logo.svg'],
    );
  } finally {
    await rm(docsRoot, { recursive: true, force: true });
  }
});

test('maps README files to index ids for the external Markdown loader', () => {
  assert.equal(generateDocsId({ entry: 'README.md' }), 'index');
  assert.equal(generateDocsId({ entry: 'guides/README.md' }), 'guides/index');
  assert.equal(generateDocsId({ entry: 'guides/setup.md' }), 'guides/setup');

  const loader = docsGlobLoader({ base: '../docs' });
  assert.equal(typeof loader.load, 'function');
});

test('normalizes Windows drive-letter and UNC paths to file URLs with a trailing slash', () => {
  const drive = normalizeDocsBase(String.raw`C:\Users\me\proj\docs`);
  assert.ok(drive instanceof URL);
  assert.equal(drive.href, 'file:///C:/Users/me/proj/docs/');

  assert.equal(normalizeDocsBase(String.raw`C:\Users\me\proj\docs${'\\'}`).href, 'file:///C:/Users/me/proj/docs/');
  assert.equal(normalizeDocsBase('D:/proj/docs').href, 'file:///D:/proj/docs/');
  assert.equal(normalizeDocsBase(String.raw`c:\My Docs`).href, 'file:///c:/My%20Docs/');
  assert.equal(normalizeDocsBase(String.raw`\\server\share\docs`).href, 'file://server/share/docs/');
});

test('normalizes POSIX absolute paths to file URLs with a trailing slash', () => {
  for (const input of ['/home/me/proj/docs', '/home/me/proj/docs/']) {
    const url = normalizeDocsBase(input);
    assert.ok(url instanceof URL);
    assert.equal(url.protocol, 'file:');
    assert.ok(url.pathname.endsWith('/proj/docs/'));
    assert.equal(url.href, `${pathToFileURL('/home/me/proj/docs').href}/`);
  }
});

test('leaves URL objects, file URL strings and relative paths unchanged', () => {
  const url = new URL('../../docs/', 'file:///proj/pkg/src/');
  assert.equal(normalizeDocsBase(url), url);
  assert.equal(normalizeDocsBase('file:///proj/docs/'), 'file:///proj/docs/');
  assert.equal(normalizeDocsBase('../docs'), '../docs');
  assert.equal(normalizeDocsBase('./docs'), './docs');
  assert.equal(normalizeDocsBase('docs'), 'docs');
});

test('docsGlobLoader accepts Windows paths, POSIX paths and URLs', () => {
  for (const base of [
    '../docs',
    String.raw`C:\Users\me\proj\docs`,
    '/home/me/proj/docs',
    new URL('../../docs/', import.meta.url),
  ]) {
    assert.equal(typeof docsGlobLoader({ base }).load, 'function');
  }
});

test('provides branded Starlight defaults and repository links', () => {
  const config = starlightPreset({
    title: 'FlowDelta',
    base: '/flow-delta/docs',
    toolSlug: 'flow-delta',
    publicRepo: 'Syntax-Syllogism/flow-delta',
  });

  assert.equal(config.title, 'FlowDelta');
  assert.equal(config.logo.alt, 'Syntax & Syllogism');
  assert.equal(existsSync(config.logo.light), true);
  assert.equal(existsSync(config.logo.dark), true);
  assert.equal(config.favicon, '/ss-wordmark.svg');
  assert.match(config.components.Footer, /[\\/]Footer\.astro$/);
  assert.equal(existsSync(config.components.Footer), true);
  assert.match(readFileSync(config.components.Footer, 'utf8'), /href="mailto:contact@syntax-syllogism\.com"/);
  assert.deepEqual(
    config.head.map(({ tag }) => tag),
    ['style'],
  );
  assert.doesNotMatch(JSON.stringify(config.head), /fonts\.googleapis\.com|fonts\.gstatic\.com/i);
  assert.match(config.head[0].content, /--sl-color-accent:var\(--sl-color-pink\)!important/);
  assert.equal(config.plugins.length, 1);
  assert.equal(config.customCss[0], '@syntax-syllogism/docs-theme/theme.css');
  assert.equal(config.social[0].href, 'https://github.com/Syntax-Syllogism/flow-delta');
  assert.equal(config.editLink.baseUrl, 'https://github.com/Syntax-Syllogism/flow-delta/edit/release/docs/');
  // Starlight's default sidebar groups by `filePath` (`../docs/x.md`), which
  // nested every page under `..` > `docs`. The preset autogenerates from the
  // docs directory instead.
  assert.deepEqual(config.sidebar, [{ autogenerate: { directory: '../docs' } }]);
});

test('maps a selected accent to the shared light and dark color scales', () => {
  const config = starlightPreset({ accent: 'orange' });

  assert.equal(
    config.head.at(-1).content,
    ':root{--sl-color-accent-low:var(--sl-color-orange-low)!important;--sl-color-accent:var(--sl-color-orange)!important;--sl-color-accent-high:var(--sl-color-orange-high)!important;}',
  );
});

test('rejects unsupported accent colors', () => {
  assert.throws(() => starlightPreset({ accent: 'yellow' }), /accent must be one of: pink, green, blue, orange/);
});

test('registers llms.txt middleware only for enabled builds', () => {
  for (const { command, llmsTxt, enabled } of [
    { command: 'build', enabled: true },
    { command: 'build', llmsTxt: {}, enabled: true },
    { command: 'build', llmsTxt: false, enabled: false },
    { command: 'dev', enabled: false },
  ]) {
    const [plugin] = starlightPreset({ title: 'Example', llmsTxt }).plugins;
    const middleware = [];
    const integrations = [];
    plugin.hooks['config:setup']({
      command,
      addIntegration: (integration) => integrations.push(integration),
      addRouteMiddleware: (entry) => middleware.push(entry),
    });

    assert.equal(middleware.length, Number(enabled));
    assert.equal('astro:build:done' in integrations[0].hooks, enabled);
    if (enabled) {
      assert.match(middleware[0].entrypoint, /[\\/]llms-txt[\\/]middleware\.mjs$/);
      assert.equal(middleware[0].order, 'post');
    }
  }
});

test('rejects invalid llmsTxt options', () => {
  for (const llmsTxt of [null, true, 'summary', 0, [], { summary: false }, { intro: 42 }, { typo: '' }]) {
    assert.throws(() => starlightPreset({ llmsTxt }), /llmsTxt must be false or an object/);
  }
});

test('self-hosts exactly the required font weights', () => {
  const stylesheet = new URL('../src/theme.css', import.meta.url);
  const css = readFileSync(stylesheet, 'utf8');
  const require = createRequire(stylesheet);
  const imports = Array.from(css.matchAll(/@import\s+['"]([^'"]+)['"]/g), ([, specifier]) => specifier);

  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/i);
  assert.deepEqual(imports.sort(), [
    '@fontsource/jetbrains-mono/300.css',
    '@fontsource/jetbrains-mono/400.css',
    '@fontsource/jetbrains-mono/500.css',
    '@fontsource/jetbrains-mono/700.css',
    '@fontsource/plus-jakarta-sans/300.css',
    '@fontsource/plus-jakarta-sans/400.css',
    '@fontsource/plus-jakarta-sans/500.css',
    '@fontsource/plus-jakarta-sans/600.css',
  ]);
  for (const specifier of imports) assert.ok(existsSync(require.resolve(specifier)));
});

test('contains the homepage page and raised-surface roles', () => {
  const css = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8');

  assert.match(css, /--sl-color-bg: #1e1e24;/);
  assert.match(css, /--sl-color-bg-inline-code: #272822;/);
  assert.match(css, /--sl-color-bg: #fcfaf2;/);
  assert.match(css, /--sl-color-bg-inline-code: #f4f0e1;/);
  assert.match(css, /--sl-content-margin-inline: auto !important;/);
});

test('normalizes docsDir into the sidebar autogenerate directory', () => {
  assert.deepEqual(starlightPreset({ docsDir: './docs/' }).sidebar, [{ autogenerate: { directory: 'docs' } }]);
  assert.equal(sidebarDirectory('..\\docs'), '../docs');
  assert.equal(sidebarDirectory('../site/../docs'), '../docs');
  assert.throws(() => sidebarDirectory('/abs/docs'), /relative/);
  assert.throws(() => sidebarDirectory('C:/docs'), /relative/);
  assert.throws(() => sidebarDirectory(''), /non-empty/);
});

test('resolves Starlight edit links cleanly for ../docs, ./docs, and ../../docs', () => {
  const repo = 'Syntax-Syllogism/flow-delta';
  const expected = 'https://github.com/Syntax-Syllogism/flow-delta/edit/release/docs/guide.md';

  for (const [docsDir, filePath] of [
    ['../docs', '../docs/guide.md'],
    ['./docs', 'docs/guide.md'],
    ['../../docs', '../../docs/guide.md'],
  ]) {
    const config = starlightPreset({ publicRepo: repo, docsDir });
    const resolved = new URL(config.editLink.baseUrl + filePath).href;
    assert.equal(resolved, expected, `docsDir=${docsDir} -> ${config.editLink.baseUrl}`);
  }

  assert.equal(
    editLinkBaseUrl('https://github.com/Syntax-Syllogism/flow-delta', './docs'),
    'https://github.com/Syntax-Syllogism/flow-delta/edit/release/',
  );
  assert.equal(
    starlightPreset({
      publicRepo: repo,
      docsDir: './docs',
      editBaseUrl: 'https://github.com/Syntax-Syllogism/flow-delta/edit/main/packages/web/',
    }).editLink.baseUrl,
    'https://github.com/Syntax-Syllogism/flow-delta/edit/main/packages/web/',
  );
});

test('all light-theme accents in theme.css meet WCAG AA 4.5:1 contrast against #fcfaf2', () => {
  const css = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8');
  const lightBlock = css.match(/:root\[data-theme='light'\]\s*\{([\s\S]*?)\}/)?.[1];
  assert.ok(lightBlock, 'expected :root[data-theme="light"] block');

  const vars = Object.fromEntries(
    [...lightBlock.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{6})\s*;/gi)].map(([, name, hex]) => [name, hex.toLowerCase()]),
  );
  assert.equal(vars['--sl-color-bg'], '#fcfaf2');

  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastRatio = (a, b) => {
    const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };

  for (const token of [
    '--sl-color-accent',
    '--sl-color-pink',
    '--sl-color-blue',
    '--sl-color-green',
    '--sl-color-orange',
  ]) {
    assert.ok(vars[token], `missing ${token}`);
    const ratio = contrastRatio(vars[token], vars['--sl-color-bg']);
    assert.ok(ratio >= 4.5, `${token} (${vars[token]}) contrast ${ratio.toFixed(2)} < 4.5`);
  }
});

test('favicon integration serves /ss-wordmark.svg in dev mode without writing to publicDir', () => {
  const [plugin] = starlightPreset({ title: 'Example' }).plugins;
  const integrations = [];
  plugin.hooks['config:setup']({
    command: 'dev',
    addIntegration: (integration) => integrations.push(integration),
    addRouteMiddleware: () => {},
  });

  const faviconIntegration = integrations.find((i) => i.name === 'syntax-syllogism-docs-theme-favicon');
  assert.ok(faviconIntegration, 'expected favicon integration');
  faviconIntegration.hooks['astro:config:setup']({ config: { base: '/example/docs' } });

  const middlewares = [];
  faviconIntegration.hooks['astro:server:setup']({
    server: { middlewares: { use: (fn) => middlewares.push(fn) } },
  });
  assert.equal(middlewares.length, 1);

  let header;
  let body;
  let nextCalled = false;
  middlewares[0](
    { url: '/example/docs/ss-wordmark.svg' },
    {
      setHeader: (k, v) => {
        header = [k, v];
      },
      end: (buf) => {
        body = buf;
      },
    },
    () => {
      nextCalled = true;
    },
  );
  assert.equal(nextCalled, false);
  assert.deepEqual(header, ['Content-Type', 'image/svg+xml']);
  assert.deepEqual(body, readFileSync(new URL('../src/wordmark-dark.svg', import.meta.url)));

  middlewares[0]({ url: '/example/docs/other.svg' }, {}, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});
