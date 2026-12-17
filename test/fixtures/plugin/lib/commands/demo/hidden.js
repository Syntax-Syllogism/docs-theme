import { Command } from '@oclif/core';

export default class Hidden extends Command {
  static summary = 'Hidden command.';
  static hidden = true;
  async run() {}
}
