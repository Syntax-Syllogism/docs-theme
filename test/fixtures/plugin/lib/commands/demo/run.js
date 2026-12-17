import { Args, Command, Flags } from '@oclif/core';

export default class Run extends Command {
  static summary = 'Run the <demo> thing.';
  static description = 'Run the <demo> thing.\n\nSecond paragraph with `code` and a | pipe.';
  static examples = [
    'Captioned example:\n<%= config.bin %> <%= command.id %> --name a \\\n  --mode fast',
    '<%= config.bin %> <%= command.id %> --name b',
    { description: 'Object form:', command: '<%= config.bin %> <%= command.id %> --name c' },
  ];
  static args = { file: Args.string({ description: 'File to read.', required: true }) };
  static flags = {
    name: Flags.string({ char: 'n', summary: 'Name to use.', description: 'Longer explanation of the name.', required: true }),
    mode: Flags.string({ summary: 'Mode.', options: ['fast', 'slow'], default: 'fast' }),
    tag: Flags.string({ summary: 'Tags, e.g. <a>.', multiple: true }),
    color: Flags.boolean({ summary: 'Use colour.', allowNo: true }),
    same: Flags.boolean({ summary: 'Same text.', description: 'Same text.' }),
    secret: Flags.boolean({ summary: 'Hidden.', hidden: true }),
    json: Flags.boolean({ summary: 'Format output as json.', helpGroup: 'GLOBAL' }),
  };
  async run() {}
}
