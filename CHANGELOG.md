# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0/).

## [Unreleased]

## [0.9.1] - 2026-12-24

### Fixed

- The footer Contact link uses `contact@syntax-syllogism.com`

### Security

- Resolved known vulnerabilities in the svgo and katex dependency chains

## [0.9.0] - 2026-12-21

### Added

- `editBaseUrl` option for `starlightPreset` to set the edit-link base URL when the docs site lives in a custom repository path

### Changed

- Minimum peer versions are now Astro 7.2.10, Starlight 0.43.2 and `@astrojs/markdown-remark` 7.3.0; `@astrojs/markdown-remark` is a required peer
- Pink, green, blue and orange accent colors are adjusted
- The favicon is no longer written into the site's `public/` directory; it is served in development and copied at build
- Contributors are asked to open issues rather than pull requests

### Fixed

- Edit links follow `docsDir` instead of always pointing at `docs/`
- The footer copyright year follows the current year instead of being fixed to 2026
- The footer Contact link uses `syntaxsyllogism@gmail.com`
- Closed `ss-overlay` dialogs stay hidden, and `ss-` elements with the `hidden` attribute stay hidden
- `ss-docs-cli-reference` normalizes shorthand `repository` values, honors `repository.directory` in source links, and omits source links for non-HTTPS repository URLs

## [0.8.0] - 2026-12-18

### Added

- `ui.css`, a framework-free stylesheet for product web UIs: palette variables, a per-product accent, and `ss-` prefixed buttons, segmented control, tags, chips, table, menu, dialog, inputs, status text and prose
- `ui-fonts.css`, with Plus Jakarta Sans and JetBrains Mono variable fonts (latin and latin-ext) bundled for offline use

### Fixed

- Closed `ss-dialog` dialogs stay hidden

## [0.7.0] - 2026-12-17

### Changed

- Fonts are self-hosted with Fontsource; the theme no longer requests Google Fonts, and the font preconnect and stylesheet head links are removed
- Published to the public npm registry
- The wordmark SVGs and the Syntax & Syllogism name and logo are excluded from the MIT license

### Fixed

- The release changelog prompt is no longer included in the npm package

## [0.6.0] - 2026-12-15

### Added

- Install project-scoped agent instructions and the bundled usage skill through
  `ss-docs-cli-reference agents install`.

## [0.5.2] - 2026-12-06

### Fixed

- Widen the optional `@oclif/core` peer range to `^4.14.0 || ^5`, so npm no
  longer fails with ERESOLVE in plugins on oclif 5.

## [0.5.1] - 2026-12-02

### Fixed

- Set a default sidebar, `[{ autogenerate: { directory: docsDir } }]`, so docs
  sites that keep their pages in `../docs` get a flat sidebar instead of
  nesting every page under `..` › `docs`. The new `docsDir` option (default
  `'../docs'`) names the docs folder relative to the docs-site root. The build
  warns when `llms.txt` has no links. An explicit `sidebar` still overrides the
  default.

## [0.5.0]

### Added

- Generate a configurable `llms.txt` index from the rendered Starlight sidebar
  by default.

## [0.4.2]

### Fixed

- `docsGlobLoader` accepts an absolute Windows, UNC or POSIX path as `base`.
  The conversion is exported as `normalizeDocsBase`.

## [0.4.1]

### Changed

- Add version output and improve CLI help.

## [0.4.0]

### Added

- `generateCliReference` and the `ss-docs-cli-reference` bin, which render a
  CLI reference page from oclif command metadata, with a `--check` mode for CI
  drift detection. `@oclif/core` is now an optional peer dependency.

## [0.3.0]

### Added

- Per-tool docs accents, selected with the `accent` option.

## [0.2.0]

### Added

- The shared wordmark, footer navigation, font preloads and Monokai surfaces.

## [0.1.1]

### Fixed

- Generated documentation sites no longer render an empty sidebar.
