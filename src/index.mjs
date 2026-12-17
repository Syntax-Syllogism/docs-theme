import { glob } from 'astro/loaders';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { llmsTxtHooks, llmsTxtMiddleware, validateLlmsTxt } from './llms-txt/index.mjs';
import { remarkRelativeMdLinks } from './remark-relative-md-links.mjs';

const themeCss = '@syntax-syllogism/docs-theme/theme.css';
const wordmarkLight = fileURLToPath(new URL('./wordmark-light.svg', import.meta.url));
const wordmarkDark = fileURLToPath(new URL('./wordmark-dark.svg', import.meta.url));
const footerComponent = fileURLToPath(new URL('./Footer.astro', import.meta.url));
const faviconName = 'ss-wordmark.svg';
const accents = new Set(['pink', 'green', 'blue', 'orange']);

const installFavicon = (publicDirectory) => {
  mkdirSync(publicDirectory, { recursive: true });
  const faviconPath = join(publicDirectory, faviconName);
  if (!existsSync(faviconPath)) copyFileSync(wordmarkDark, faviconPath);
};

const brandPlugin = (toolSlug, { title, llmsTxt }) => ({
  name: 'syntax-syllogism-docs-theme',
  hooks: {
    'config:setup': ({ addIntegration, addRouteMiddleware, command }) => {
      const generateLlmsTxt = command === 'build' && llmsTxt !== false;
      if (generateLlmsTxt) addRouteMiddleware(llmsTxtMiddleware);

      addIntegration({
        name: 'syntax-syllogism-docs-theme-assets',
        hooks: {
          ...(generateLlmsTxt ? llmsTxtHooks({ title, ...llmsTxt }) : {}),
          'astro:config:setup': ({ config, updateConfig }) => {
            installFavicon(fileURLToPath(config.publicDir));
            updateConfig({
              vite: {
                define: {
                  'import.meta.env.SS_TOOL_SLUG': JSON.stringify(toolSlug ?? ''),
                },
              },
            });
          },
        },
      });
    },
  },
});

/**
 * Return the shared Starlight configuration used by each tool's docs site.
 * Project-specific navigation remains in the scaffolded site; these defaults
 * keep the shell, repository links, and code examples consistent.
 */
/**
 * Turn a docs loader base (as passed to `docsGlobLoader`) into the directory
 * Starlight's sidebar autogeneration matches. Starlight compares it against
 * each entry's `filePath`, which is relative to the Astro project root, so
 * `'./docs'` becomes `'docs'` and `'../docs/'` becomes `'../docs'`.
 */
export function sidebarDirectory(docsDir) {
  if (typeof docsDir !== 'string' || !docsDir.trim()) {
    throw new Error(`docsDir must be a non-empty relative path (got ${JSON.stringify(docsDir)}).`);
  }
  const directory = posix.normalize(docsDir.trim().replaceAll('\\', '/')).replace(/\/+$/, '');
  if (posix.isAbsolute(directory) || /^[A-Za-z]:/.test(directory)) {
    throw new Error(`docsDir must be relative to the docs-site project root (got '${docsDir}').`);
  }
  return directory;
}

export function starlightPreset({ title, toolSlug, publicRepo, accent = 'pink', llmsTxt, docsDir = '../docs' } = {}) {
  if (!accents.has(accent)) {
    throw new Error(`accent must be one of: ${[...accents].join(', ')} (got '${accent}').`);
  }
  validateLlmsTxt(llmsTxt);
  const directory = sidebarDirectory(docsDir);

  const repositoryUrl = publicRepo ? `https://github.com/${publicRepo}` : undefined;
  const accentHead = {
    tag: 'style',
    content:
      `:root{--sl-color-accent-low:var(--sl-color-${accent}-low)!important;` +
      `--sl-color-accent:var(--sl-color-${accent})!important;` +
      `--sl-color-accent-high:var(--sl-color-${accent}-high)!important;}`,
  };

  return {
    title,
    logo: {
      light: wordmarkDark,
      dark: wordmarkLight,
      alt: 'Syntax & Syllogism',
    },
    favicon: `/${faviconName}`,
    head: [accentHead],
    components: { Footer: footerComponent },
    plugins: [brandPlugin(toolSlug, { title, llmsTxt })],
    // Starlight's default sidebar groups pages by `filePath`, which is
    // relative to the project root. The docs live outside `srcDir`
    // (`../docs/x.md`), so every page ended up nested under `..` > `docs`.
    // Autogenerating from the docs directory strips that prefix and keeps
    // subdirectories as groups. Sites with their own `sidebar` override this.
    sidebar: [{ autogenerate: { directory } }],
    social: repositoryUrl ? [{ icon: 'github', label: 'GitHub', href: repositoryUrl }] : undefined,
    editLink: repositoryUrl ? { baseUrl: `${repositoryUrl}/edit/release/docs/` } : undefined,
    expressiveCode: { themes: ['github-dark'] },
    customCss: [themeCss],
  };
}

/** Map README files to the root route while preserving their source names. */
export function generateDocsId({ entry }) {
  return entry.replace(/\.md$/i, '').replace(/(^|\/)README$/i, '$1index');
}

const windowsAbsolutePath = /^(?:[A-Za-z]:[\\/]|\\\\|\/\/)/;

/**
 * Astro resolves a glob `base` with `new URL(base, config.root)`, so a Windows
 * path such as `C:\docs` parses as a URL with the scheme `c:` and fails with
 * "The URL must be of scheme file". Turn an absolute filesystem path string
 * (Windows drive-letter, UNC or POSIX) into a `file:` URL with a trailing
 * slash. URL objects, `file:` URL strings and relative strings are returned
 * unchanged, so Astro keeps resolving relative bases against the project root.
 */
export function normalizeDocsBase(base) {
  if (typeof base !== 'string') return base;

  let url;
  if (windowsAbsolutePath.test(base)) {
    url = pathToFileURL(base, { windows: true });
  } else if (base.startsWith('/')) {
    url = pathToFileURL(base);
  } else {
    return base;
  }

  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

/** Configure Astro's external Markdown loader for a tool's docs directory. */
export function docsGlobLoader({ base }) {
  return glob({
    base: normalizeDocsBase(base),
    pattern: '**/*.md',
    generateId: generateDocsId,
  });
}

export { remarkRelativeMdLinks };

// Loaded lazily: `@oclif/core` is only needed by plugins that generate the CLI reference, not by docs sites.
export const generateCliReference = async (options) =>
  (await import('./cli-reference/index.mjs')).generateCliReference(options);
