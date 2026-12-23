import { Command } from "commander";
import { PostNitroClient } from "../lib/client.js";
import { resolveApiKey } from "../lib/config-store.js";
import { printResult, action } from "../lib/output.js";
import { parseTheme } from "../lib/v3.js";

export function registerTemplateCommands(program: Command): void {
  const template = program
    .command("template")
    .description("Browse templates; on a v3 key, also create, change, copy and delete the workspace's own");
  const client = async (cmd: Command) => new PostNitroClient(await resolveApiKey(cmd.optsWithGlobals().apiKey));
  const V3_ONLY = "v3 keys only (keys made for the v3 editor)";

  template
    .command("list")
    .description("List available carousel templates")
    .option("--page <n>", "Page number", "1")
    .option("--limit <n>", "Results per page (max 50)", "10")
    .action(
      action(async (opts, cmd: Command) => {
        const globals = cmd.optsWithGlobals();
        const client = new PostNitroClient(await resolveApiKey(globals.apiKey));
        const response = await client.listTemplates(Number(opts.page), Number(opts.limit));
        const templates = response.data.templates;
        printResult({
          count: templates.length,
          templates: templates.map((t) => ({
            id: t.id,
            name: t.name,
            aspectRatio: t.size?.id ?? null,
            width: t.size?.dimensions?.width ?? null,
            height: t.size?.dimensions?.height ?? null,
            ...(t.version !== undefined ? { version: t.version } : {}),
            ...(t.deprecated ? { deprecated: true } : {}),
          })),
          page: Number(opts.page),
          limit: Number(opts.limit),
        });
      })
    );

  template
    .command("create")
    .description(`Create a template for this workspace from a base, with a theme over it (${V3_ONLY})`)
    .requiredOption("--name <name>", "The template's name")
    .option("--base-template-id <id>", "The template to start from (`template list`); left out, the post type's starting slides")
    .option("--post-type <type>", "CAROUSEL | IMAGE | VIDEO, needed without --base-template-id")
    .option("--theme <json>", "Colours and fonts, as JSON or @file.json")
    .action(
      action(async (opts, cmd: Command) => {
        const theme = await parseTheme(opts.theme);
        const response = await (await client(cmd)).createTemplate({
          name: opts.name,
          ...(opts.baseTemplateId ? { baseTemplateId: opts.baseTemplateId } : {}),
          ...(opts.postType ? { postType: String(opts.postType).toUpperCase() } : {}),
          ...(theme ? { theme } : {}),
        });
        printResult({ success: true, template: response.data.template });
      })
    );

  template
    .command("get <id>")
    .description(`A template's colours, fonts, size and slides' layouts (${V3_ONLY})`)
    .action(
      action(async (id: string, _opts, cmd: Command) => {
        const response = await (await client(cmd)).getTemplate(id);
        printResult({ template: response.data.template });
      })
    );

  template
    .command("update <id>")
    .description(`Rename one of the workspace's templates or change its theme; --theme null puts the default colours and fonts back (${V3_ONLY})`)
    .option("--name <name>", "A new name")
    .option("--theme <json>", "Colours and fonts laid over its own, as JSON or @file.json, or null")
    .action(
      action(async (id: string, opts, cmd: Command) => {
        const theme = await parseTheme(opts.theme);
        if (opts.name === undefined && theme === undefined) throw new Error("Give --name, --theme or both.");
        const response = await (await client(cmd)).updateTemplate(id, {
          ...(opts.name !== undefined ? { name: opts.name } : {}),
          ...(theme !== undefined ? { theme } : {}),
        });
        printResult({ success: true, template: response.data.template });
      })
    );

  template
    .command("duplicate <id>")
    .description(`Copy a template (a built-in one too) into the workspace, to change the copy (${V3_ONLY})`)
    .option("--name <name>", "The copy's name")
    .action(
      action(async (id: string, opts, cmd: Command) => {
        const response = await (await client(cmd)).duplicateTemplate(id, opts.name);
        printResult({ success: true, template: response.data.template });
      })
    );

  template
    .command("delete <id>")
    .description(`Delete one of the workspace's templates (can't be undone); designs made from it are kept (${V3_ONLY})`)
    .option("--yes", "Confirm the destructive action (required — otherwise the command refuses to run)", false)
    .action(
      action(async (id: string, opts, cmd: Command) => {
        if (!opts.yes) throw new Error("Refusing to delete a template without --yes. Pass --yes to confirm.");
        await (await client(cmd)).deleteTemplate(id);
        printResult({ success: true, id });
      })
    );
}
