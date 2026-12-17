import starlight from '@astrojs/starlight';
import { starlightPreset } from '@syntax-syllogism/docs-theme';
import { defineConfig } from 'astro/config';

const mode = process.env.LLMS_FIXTURE_MODE;
const explicit = mode === 'explicit';
const llmsTxt =
  mode === 'disabled' ? false : explicit ? { summary: 'Example summary.', intro: 'Read this first.' } : undefined;

export default defineConfig({
  site: explicit ? undefined : 'https://example.com',
  base: '/example/docs',
  trailingSlash: explicit ? 'never' : 'always',
  integrations: [
    starlight({
      ...starlightPreset({ title: 'Example Docs', llmsTxt }),
      ...(explicit && {
        sidebar: [
          { label: 'Start here', slug: '' },
          {
            label: 'Guides',
            items: [
              { label: 'Details', items: [{ label: 'Reference menu label', slug: 'reference' }] },
              { slug: 'setup' },
            ],
          },
        ],
      }),
    }),
  ],
});
