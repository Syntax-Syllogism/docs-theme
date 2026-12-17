---
name: ss-docs-cli-reference-usage
description: Generate or check a Markdown CLI reference page from an oclif plugin with ss-docs-cli-reference.
---

# ss-docs-cli-reference

- Install the plugin’s compatible `@oclif/core` and compile the plugin so oclif can load its command metadata. The generator includes visible commands and uses their descriptions, aliases, arguments, flags and examples.
- Run `ss-docs-cli-reference` from the plugin root to write `docs/cli-reference.md`. To select another plugin and output, use `ss-docs-cli-reference --root ./packages/flow-cli --out docs/commands.md --title "Flow CLI reference"`. Output paths are relative to the plugin root.
- Use the same options with `--check` in CI. If the page is stale, rebuild the plugin, regenerate the page and review the diff before committing it.

See the [tool guide](https://github.com/Syntax-Syllogism/docs-theme#cli-reference) for more examples and configuration.
