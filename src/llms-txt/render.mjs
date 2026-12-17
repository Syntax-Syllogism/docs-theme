import { normalizePathname } from './state.mjs';

function* flattenLinks(entries) {
  for (const entry of entries) {
    if (entry.type === 'link') yield entry;
    else yield* flattenLinks(entry.entries);
  }
}

const localOrigin = 'https://starlight.invalid';
const singleLine = (text) => text.trim().replace(/\s*\r?\n\s*/g, ' ');

export function collectLlmsSections({ sidebar, pages, site }) {
  const seen = new Set();
  const siteOrigin = site && new URL(site).origin;
  const groups = [
    { label: 'Docs', entries: sidebar.filter(({ type }) => type === 'link') },
    ...sidebar.filter(({ type }) => type === 'group'),
  ];

  return groups.flatMap(({ label, entries }) => {
    const links = [];
    for (const { href, label: linkLabel } of flattenLinks(entries)) {
      const resolved = new URL(href, site ?? localOrigin);
      const url = site ? resolved.href : href;
      if (seen.has(url)) continue;
      seen.add(url);

      const isLocal = site ? resolved.origin === siteOrigin : href.startsWith('/') && !href.startsWith('//');
      const page = isLocal ? pages.get(normalizePathname(resolved.pathname)) : undefined;
      links.push({ title: page?.title ?? linkLabel, url, page });
    }
    return links.length ? [{ label: label === 'docs' ? 'Docs' : label, links }] : [];
  });
}

export function renderLlmsTxt(options, sections = collectLlmsSections(options)) {
  const { title, summary, intro } = options;
  const blocks = [`# ${singleLine(title)}`];
  if (summary?.trim())
    blocks.push(
      summary
        .trim()
        .split(/\r?\n/)
        .map((line) => `> ${line}`)
        .join('\n'),
    );
  if (intro?.trim()) blocks.push(intro.trim());

  for (const { label, links } of sections) {
    const lines = links.map(({ title: linkTitle, url, page }) => {
      const text = singleLine(linkTitle).replace(/[\\[\]]/g, '\\$&');
      const destination = /[\s()]/.test(url) ? `<${url}>` : url;
      const description = page?.description?.trim();
      return `- [${text}](${destination})${description ? `: ${singleLine(description)}` : ''}`;
    });
    blocks.push(`## ${singleLine(label)}`, lines.join('\n'));
  }

  return `${blocks.join('\n\n')}\n`;
}
