import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const targetDir = join(root, 'src', 'ui', 'fonts');
const require = createRequire(import.meta.url);

export const UI_FONT_SOURCES = [
  {
    pkg: '@fontsource-variable/plus-jakarta-sans',
    files: [
      ['files/plus-jakarta-sans-latin-ext-wght-normal.woff2', 'plus-jakarta-sans-latin-ext-wght-normal.woff2'],
      ['files/plus-jakarta-sans-latin-wght-normal.woff2', 'plus-jakarta-sans-latin-wght-normal.woff2'],
      ['LICENSE', 'OFL-plus-jakarta-sans.txt'],
    ],
  },
  {
    pkg: '@fontsource-variable/jetbrains-mono',
    files: [
      ['files/jetbrains-mono-latin-ext-wght-normal.woff2', 'jetbrains-mono-latin-ext-wght-normal.woff2'],
      ['files/jetbrains-mono-latin-wght-normal.woff2', 'jetbrains-mono-latin-wght-normal.woff2'],
      ['LICENSE', 'OFL-jetbrains-mono.txt'],
    ],
  },
];

export const syncUiFonts = () => {
  mkdirSync(targetDir, { recursive: true });
  for (const { pkg, files } of UI_FONT_SOURCES) {
    const pkgDir = dirname(require.resolve(`${pkg}/package.json`));
    for (const [srcRel, destName] of files) {
      copyFileSync(join(pkgDir, srcRel), join(targetDir, destName));
    }
  }
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  syncUiFonts();
}
