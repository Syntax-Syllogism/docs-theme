export const storeKey = Symbol.for('syntax-syllogism.docs-theme.llms-txt');

export function normalizePathname(pathname) {
  return pathname.replace(/\/+$/, '') || '/';
}
