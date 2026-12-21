# Docs Theme

Shared Syntax & Syllogism theme for [Astro Starlight](https://starlight.astro.build/)
documentation sites. It provides branded navigation, light and dark color palettes,
four accent colors, Markdown helpers, and a generated `llms.txt` index.
Plus Jakarta Sans and JetBrains Mono are self-hosted through Fontsource, so the
theme makes no third-party font requests.

## Install

Requires Node.js 22 or later, Astro 7.2.10 or later, `@astrojs/markdown-remark` 7.3.0 or later, and Starlight 0.43.2 or later.

```bash
npm install @syntax-syllogism/docs-theme astro @astrojs/starlight @astrojs/markdown-remark
```

The optional peer `@oclif/core` (`^4.14.0 || ^5`) is required only when generating
the CLI reference for an oclif plugin.

## Usage

### Starlight preset

Use `starlightPreset` in your Astro configuration. This example assumes that
the Markdown docs directory is a sibling of the Astro project.

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import starlight from '@astrojs/starlight';
import { starlightPreset, remarkRelativeMdLinks } from '@syntax-syllogism/docs-theme';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  markdown: {
    processor: unified({
      remarkPlugins: [[remarkRelativeMdLinks, { docsRoot: fileURLToPath(new URL('../docs/', import.meta.url)) }]],
    }),
  },
  integrations: [
    starlight(
      starlightPreset({
        title: 'Example Tool',
        toolSlug: 'example-tool',
        publicRepo: 'Syntax-Syllogism/example-tool',
        accent: 'green',
        docsDir: '../docs',
        llmsTxt: { summary: 'Documentation for Example Tool.' },
      }),
    ),
  ],
});
```

| Option        | Description                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `title`       | Starlight site title.                                                                                                     |
| `toolSlug`    | Optional tool slug for the footer link at `https://syntax-syllogism.com/<toolSlug>/`.                                     |
| `publicRepo`  | Optional GitHub `owner/repo` for the social link and page edit links.                                                     |
| `accent`      | `pink` (default), `green`, `blue`, or `orange`.                                                                           |
| `docsDir`     | Docs directory relative to the Astro project root (`../docs` by default), used for sidebar autogeneration and edit links. |
| `editBaseUrl` | Optional explicit Starlight `editLink.baseUrl` override when the docs site lives in a custom repo path.                   |
| `llmsTxt`     | Optional object with `summary` and `intro` strings, or `false` to disable generation.                                     |

The preset includes the theme stylesheet, branded wordmarks and footer, a favicon,
and the GitHub Dark code highlighting theme. You can override Starlight options,
such as `sidebar`, by spreading the preset into your own Starlight configuration.

### Markdown content

Use `docsGlobLoader` to load Markdown from the docs directory. Set `base` to the
same directory that `docsDir` points to in the preset.

```js
// src/content.config.mjs
import { defineCollection } from 'astro:content';
import { docsSchema } from '@astrojs/starlight/schema';
import { docsGlobLoader } from '@syntax-syllogism/docs-theme';

export const collections = {
  docs: defineCollection({
    loader: docsGlobLoader({ base: '../docs' }),
    schema: docsSchema(),
  }),
};
```

The loader uses the `**/*.md` glob and accepts relative paths, absolute
filesystem paths, and file URLs. It uses the exported `generateDocsId({ entry })`
helper to strip `.md` extensions and map `README.md` to `index` at each directory
level. For example, `guides/README.md` becomes `guides/index`.

The `remarkRelativeMdLinks` plugin, configured in `astro.config.mjs` above,
converts relative Markdown links within `docsRoot` to Starlight routes while
preserving query strings and anchors. Set its optional `base` to the site's
URL path prefix, such as `/example-tool/docs`, if the site is hosted below a
domain's root. The plugin also handles reference-style link definitions.

### llms.txt

During builds, the preset generates `llms.txt` in the output directory using
the rendered Starlight sidebar. The index includes page titles, links, and
available page descriptions. Configure Astro's `site` URL for absolute links.
Set `llmsTxt` to an object with optional `summary` (a blockquote below the title)
and `intro` (Markdown text before the links), or set `llmsTxt: false` to disable
generation. The integration warns about pages missing descriptions and an empty
sidebar.

### CLI reference

The `ss-docs-cli-reference` command generates Markdown documentation from the
visible commands in an oclif plugin. Install the package and a compatible
`@oclif/core` in the plugin project, then compile the plugin so oclif can load
its command metadata. From the plugin root, run:

```bash
npx ss-docs-cli-reference
npx ss-docs-cli-reference --check
```

The default output is `docs/cli-reference.md`. `--check` exits with status 1
if the page is missing or out of date, without writing the file.

Use `--root` to select a plugin directory, `--out` to set the output path
relative to the plugin root, or `--title` to set the page title.

```bash
npx ss-docs-cli-reference --root ./packages/flow-cli --out docs/commands.md --title "Flow CLI reference"
```

To install project-scoped agent instructions and the bundled usage skill, run:

```bash
npx ss-docs-cli-reference agents install
```

### App UI stylesheet

`ui.css` styles product web UIs outside Starlight, such as local dashboards and
tools, with no framework or build step. It holds the palette as CSS variables
and `ss-` prefixed components: buttons, a segmented control, tags and toggle
chips, tables, menus, dialogs, inputs, status text and Markdown prose.
`ui-fonts.css` serves Plus Jakarta Sans and JetBrains Mono from files next to
it, so pages work offline.

```html
<html class="dark" data-ss-accent="blue">
  <link rel="stylesheet" href="ui-fonts.css" />
  <link rel="stylesheet" href="ui.css" />
  ...
  <button class="ss-btn ss-btn-primary">Save</button>
</html>
```

Import them as `@syntax-syllogism/docs-theme/ui.css` and
`@syntax-syllogism/docs-theme/ui-fonts.css` with a bundler, or copy `src/ui/`
into an app that serves its own files. The `dark` class on `html` selects the
dark theme. `data-ss-accent` takes `green`, `blue` or `orange`; pink is the
default. The fonts are under the SIL Open Font License 1.1; the license texts
are in `src/ui/fonts/`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md). Run `npm install` and `npm test` to test
changes locally.

## Security

See [SECURITY.md](SECURITY.md) for how to report vulnerabilities.

## License

[MIT](LICENSE) © Jacob Richter, with an exclusion for brand assets.

The MIT license does not cover `src/wordmark-dark.svg`, `src/wordmark-light.svg`,
or the "Syntax & Syllogism" name and logo. These assets may not be reused,
modified or redistributed outside this package's use as the theme for
Syntax & Syllogism projects without written permission.
