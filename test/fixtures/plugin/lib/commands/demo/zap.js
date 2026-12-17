import { Args, Command } from '@oclif/core';

export default class Zap extends Command {
  static summary = 'Has an alias and custom usage.';
  static aliases = ['demo:old'];
  static usage = ['<%= command.id %> [FOO]', 'demo zap --other'];
  static examples = [
    'Two commands:\n<%= config.bin %> <%= command.id %> a\n<%= config.bin %> <%= command.id %> b',
    'Not a caption\n<%= config.bin %> <%= command.id %> c',
  ];
  static args = { foo: Args.string({ description: 'Foo.' }) };
  async run() {}
}
