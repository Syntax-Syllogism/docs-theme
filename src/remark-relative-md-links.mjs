import path from 'node:path';

import { visit } from 'unist-util-visit';

/**
 * Rewrite links between Markdown files to the corresponding Starlight route.
 * The source tree is never changed: this operates only on the parsed AST.
 */
export function remarkRelativeMdLinks({ base = '', docsRoot } = {}) {
  const root = path.resolve(docsRoot);
  const prefix = base.replace(/\/$/, '');

  return (tree, file) => {
    visit(tree, ['link', 'definition'], (node) => {
      const url = node.url;
      if (!url) return;
      if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return;
      if (url.startsWith('/') || url.startsWith('#')) return;

      const match = url.match(/^([^?#]+\.md)(\?[^#]*)?(#.*)?$/i);
      if (!match) return;

      const [, target, query = '', hash = ''] = match;
      const absoluteTarget = path.resolve(path.dirname(file.path), target);
      const relativeTarget = path.relative(root, absoluteTarget);
      if (relativeTarget.startsWith('..')) return;

      let slug = relativeTarget.split(path.sep).join('/').replace(/\.md$/i, '');
      if (/^(readme|index)$/i.test(slug)) slug = '';
      else slug = slug.replace(/\/(readme|index)$/i, '');

      node.url = `${prefix}/${slug}${slug ? '/' : ''}${query}${hash}`;
    });
  };
}
