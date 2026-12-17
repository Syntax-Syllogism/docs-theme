import { docsSchema } from '@astrojs/starlight/schema';
import { docsGlobLoader } from '@syntax-syllogism/docs-theme';
import { defineCollection } from 'astro:content';

export const collections = {
  docs: defineCollection({ loader: docsGlobLoader({ base: '../docs' }), schema: docsSchema() }),
};
