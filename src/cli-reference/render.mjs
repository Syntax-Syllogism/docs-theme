import { displayId, renderTemplate, renderUsage } from './usage.mjs';

const escapeProse = (text) =>
  text
    .split(/(`[^`]*`)/)
    .map((part, index) => (index % 2 ? part : part.replaceAll('<', '\\<')))
    .join('');

const paragraphs = (text) =>
  String(text)
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const code = (text) => `\`${text}\``;

const codeBlock = (text) => `\`\`\`bash\n${text}\n\`\`\``;

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s/g, '-');

const listValue = (value) => (Array.isArray(value) ? value.join(', ') : String(value));

// oclif sorts flags with a short char first (by char), then by name.
const sortFlags = (flags) =>
  [...flags].sort(
    (a, b) =>
      Number(!a.char) - Number(!b.char) || (a.char ?? '').localeCompare(b.char ?? '') || a.name.localeCompare(b.name),
  );

const flagHeading = (flag) => {
  const long = flag.allowNo ? `--[no-]${flag.name}` : `--${flag.name}`;
  const names = flag.char ? `-${flag.char}, ${long}` : long;
  let heading = `#### ${code(names)}`;
  if (flag.type !== 'boolean') {
    const placeholder = flag.options ? '<option>' : '<value>';
    heading += ` ${code(flag.multiple ? `${placeholder}...` : placeholder)}`;
  }
  if (flag.required) heading += ' · required';
  return heading;
};

const optionsAndDefault = ({ options, default: value }) => {
  const parts = [];
  if (options?.length) parts.push(`Options: ${options.map(code).join(' · ')}`);
  // Function defaults are dynamic; the README omits them too.
  if (value !== undefined && typeof value !== 'function') parts.push(`Default: ${code(listValue(value))}`);
  return parts.length ? [parts.join(' · ')] : [];
};

const entryBody = (entry) => {
  const summary = entry.summary;
  const blocks = [];
  if (summary) blocks.push(escapeProse(summary));
  blocks.push(...optionsAndDefault(entry));
  const description = entry.description?.trim();
  if (description && description !== summary?.trim()) {
    blocks.push(...paragraphs(description).map(escapeProse));
  }
  return blocks;
};

const flagEntry = (flag) => [flagHeading(flag), ...entryBody(flag)].join('\n\n');

const argEntry = (arg) => {
  const heading = `#### ${code(arg.name)}${arg.required ? ' · required' : ''}`;
  const blocks = [];
  if (arg.description) blocks.push(escapeProse(arg.description.trim()));
  blocks.push(...optionsAndDefault(arg));
  return [heading, ...blocks].join('\n\n');
};

// Mirrors CommandHelp.examples: a leading caption line only when every later line is a command.
// Lines ending in `\` continue the command on the next line and are joined into one.
const exampleParts = (example, ctx) => {
  const raw = renderTemplate(typeof example === 'string' ? example : (example.command ?? ''), ctx);
  const isCommand = (line) => line.startsWith(ctx.bin) || line.startsWith(`$ ${ctx.bin}`);
  const groups = [];
  let continuing = false;
  for (const line of raw.split(/\r?\n/).filter(Boolean)) {
    if (continuing) groups[groups.length - 1].push(line);
    else groups.push([line]);
    continuing = /\\\s*$/.test(line);
  }
  const joined = groups.map((lines) =>
    lines
      .join(' ')
      .replace(/\\\s+/g, ' ')
      .replace(/^\s*\$\s+/, '')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  if (typeof example !== 'string') {
    return [
      ...(example.description ? [{ text: renderTemplate(example.description, ctx).trim() }] : []),
      ...joined.map((command) => ({ command })),
    ];
  }
  const captioned =
    groups.length >= 2 && !isCommand(groups[0][0]) && groups.slice(1).every(([line]) => isCommand(line));
  return joined.map((text, index) =>
    (captioned && index === 0) || !isCommand(groups[index][0]) ? { text } : { command: text },
  );
};

export const sourceLink = ({ command, repoUrl, repoDirectory, version }) => {
  if (!repoUrl || !command.relativePath) return undefined;
  let parsed;
  try {
    parsed = new URL(repoUrl);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== 'https:' || !parsed.hostname) return undefined;
  const relPath = command.relativePath
    .join('/')
    .replace(/^lib\//, 'src/')
    .replace(/\.js$/, '.ts');
  const directory = repoDirectory
    ?.trim()
    .replaceAll('\\', '/')
    .replace(/^\.\//, '')
    .replace(/^\/+|\/+$/g, '');
  const path = directory ? `${directory}/${relPath}` : relPath;
  return `_See code: [${path}](${repoUrl.replace(/\/+$/, '')}/blob/v${version}/${path})_`;
};

const section = (title, blocks) => (blocks.length ? [`### ${title}`, ...blocks] : []);

const renderCommand = (command, data, usageOf) => {
  const { bin } = data;
  const ctx = { bin, id: command.id };
  const flags = Object.entries(command.flags ?? {})
    .map(([name, flag]) => ({ ...flag, name: flag.name ?? name }))
    .filter((flag) => !flag.hidden);
  const global = sortFlags(flags.filter((flag) => flag.helpGroup === 'GLOBAL'));
  const local = sortFlags(flags.filter((flag) => flag.helpGroup !== 'GLOBAL'));
  const args = Object.entries(command.args ?? {}).map(([name, arg]) => ({ ...arg, name: arg.name ?? name }));

  const summary = command.summary?.trim();
  const descriptionParagraphs = command.description ? paragraphs(command.description) : [];
  if (descriptionParagraphs[0] === summary) descriptionParagraphs.shift();

  const examples = (command.examples ?? []).map((example) => exampleParts(example, ctx));
  const aliases = (command.aliases ?? []).map((alias) => code(`${bin} ${displayId(alias)}`));
  const link = sourceLink({
    command,
    repoUrl: data.repoUrl,
    repoDirectory: data.repoDirectory,
    version: data.version,
  });

  return [
    `## ${code(`${bin} ${displayId(command.id)}`)}`,
    ...(summary ? [escapeProse(summary)] : []),
    ...section(
      'Usage',
      usageOf(command).map((line) => codeBlock(line)),
    ),
    ...section('Arguments', args.map(argEntry)),
    ...section('Flags', local.map(flagEntry)),
    ...section('Global flags', global.map(flagEntry)),
    ...section('Description', descriptionParagraphs.map(escapeProse)),
    ...section(
      'Examples',
      examples.flat().map((part) => (part.command === undefined ? escapeProse(part.text) : codeBlock(part.command))),
    ),
    ...section('Aliases', aliases),
    ...(link ? [link] : []),
  ].join('\n\n');
};

export const renderMarkdown = (
  data,
  { title = 'CLI reference', description, usageOf = (command) => renderUsage(command, data.config) } = {},
) => {
  const { bin, commands } = data;
  const index = commands.map((command) => {
    const heading = `${bin} ${displayId(command.id)}`;
    return `* [${code(heading)}](#${slug(heading)})`;
  });
  const tool = (data.pluginName ?? bin).replace(/^@[^/]+\//, '');
  const lede = `Every ${tool} command with its usage, flags and examples, generated from the oclif command metadata.`;
  return (
    [
      '---',
      `title: ${JSON.stringify(String(title))}`,
      `description: ${JSON.stringify(String(description ?? lede))}`,
      'tableOfContents:',
      '  maxHeadingLevel: 2',
      '---',
      '<!-- Generated by ss-docs-cli-reference from oclif command metadata. Do not edit by hand. -->',
      '',
      lede,
      '',
      index.join('\n'),
      '',
      commands.map((command) => renderCommand(command, data, usageOf)).join('\n\n'),
    ].join('\n') + '\n'
  );
};
