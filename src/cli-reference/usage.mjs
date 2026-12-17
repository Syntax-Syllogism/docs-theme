import oclif from '@oclif/core';

const { CommandHelp } = oclif;

export const displayId = (id) => id.replaceAll(':', ' ');

export const renderTemplate = (text, { bin, id }) =>
  text.replace(/<%=\s*config\.bin\s*%>/g, bin).replace(/<%=\s*command\.id\s*%>/g, displayId(id));

/**
 * Single-line usage strings, without the `$ ` prefix, equal (whitespace
 * collapsed) to the README USAGE lines.
 */
export const renderUsage = (command, config) => {
  const bin = config.bin;
  const custom = [command.usage].flat().filter(Boolean);
  const configuredId = command.id.replaceAll(':', config.topicSeparator ?? ':');
  const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Mirrors CommandHelp.usage: drop a leading command id, then prefix `bin <id>`.
  const lines = custom.length
    ? custom.map((line) => {
        const rest = line
          .replace('<%= command.id %>', '')
          .replace(new RegExp(`^${escaped(command.id)}`), '')
          .replace(new RegExp(`^${escaped(configuredId)}`), '')
          .trim();
        return renderTemplate(`${bin} ${displayId(command.id)} ${rest}`, { bin, id: command.id });
      })
    : [`${bin} ${renderTemplate(new CommandHelp(command, config, {}).defaultUsage(), { bin, id: command.id })}`];
  return lines.map((line) => line.replace(/\s+/g, ' ').trim());
};
