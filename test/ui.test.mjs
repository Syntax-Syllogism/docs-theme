import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { UI_FONT_SOURCES } from '../scripts/sync-ui-fonts.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

test('ui exports point at files that exist', () => {
  for (const key of ['./ui.css', './ui-fonts.css']) {
    assert.ok(pkg.exports[key], `missing export ${key}`);
    assert.ok(existsSync(path.join(root, pkg.exports[key])), `${key} target missing`);
  }
});

test('every font URL in ui-fonts.css resolves to a bundled file', () => {
  const css = read('src/ui/ui-fonts.css');
  const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1].replace(/["']/g, ''));
  assert.ok(urls.length >= 4);
  for (const url of urls) {
    assert.ok(!/^https?:/.test(url), `remote font URL ${url}`);
    assert.ok(existsSync(path.join(root, 'src/ui', url)), `missing ${url}`);
  }
  for (const license of ['OFL-plus-jakarta-sans.txt', 'OFL-jetbrains-mono.txt']) {
    assert.ok(existsSync(path.join(root, 'src/ui/fonts', license)), `missing ${license}`);
  }
});

test('ui.css classes are namespaced and it loads nothing remote', () => {
  const css = read('src/ui/ui.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const classes = new Set([...css.matchAll(/\.(-?[a-z][\w-]*)/gi)].map((m) => m[1]));
  // `dark` is the site-wide theme class on <html>.
  const stray = [...classes].filter((c) => !c.startsWith('ss-') && c !== 'dark');
  assert.deepEqual(stray, []);
  assert.doesNotMatch(css, /@import|url\(/);
});

test('ui.css uses only palette colors', () => {
  const css = read('src/ui/ui.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const palette = new Set([
    '#fcfaf2',
    '#f4f0e1',
    '#272822',
    '#706e5f',
    '#d0205a',
    '#5b751a',
    '#0f7698',
    '#a85600',
    '#1e1e24',
    '#f8f8f2',
    '#938e78',
    '#fa4989',
    '#a6e22e',
    '#66d9ef',
    '#fd971f',
    '#fff',
  ]);
  const hexes = [...css.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0].toLowerCase());
  assert.deepEqual(
    hexes.filter((h) => !palette.has(h)),
    [],
  );
});

test('closed <dialog> elements and [hidden] ss-* elements stay hidden', () => {
  const css = read('src/ui/ui.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(
    css,
    /dialog\.ss-dialog:not\(\[open\]\)\s*,\s*dialog\.ss-overlay:not\(\[open\]\)\s*\{\s*display:\s*none;/,
  );
  assert.match(css, /\[class\*='ss-'\]\[hidden\]\s*\{\s*display:\s*none\s*!important;/);
});

test('vendored UI font and license bytes match installed Fontsource variable packages', () => {
  const require = createRequire(import.meta.url);
  for (const { pkg, files } of UI_FONT_SOURCES) {
    const pkgDir = path.dirname(require.resolve(`${pkg}/package.json`));
    for (const [srcRel, destName] of files) {
      const expected = readFileSync(path.join(pkgDir, srcRel));
      const actual = readFileSync(path.join(root, 'src/ui/fonts', destName));
      assert.deepEqual(actual, expected, `${destName} drifted from ${pkg}/${srcRel}; run npm run sync:ui-fonts`);
    }
  }
});
