import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

import { normalizePathname, storeKey } from './state.mjs';

export const onRequest = defineRouteMiddleware((ctx) => {
  const store = globalThis[storeKey];
  if (!store || !ctx.isPrerendered) return;

  const { entry, sidebar, siteTitle } = ctx.locals.starlightRoute;
  if (entry.id === '404') return;

  const pathname = normalizePathname(ctx.url.pathname);
  if (!store.sidebar || pathname === normalizePathname(import.meta.env.BASE_URL)) {
    store.sidebar = structuredClone(sidebar);
    store.siteTitle = siteTitle;
  }
  const { title, description } = entry.data;
  store.pages.set(pathname, { id: entry.id, title, description });
});
