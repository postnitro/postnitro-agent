import { Command } from "commander";
import { readFile, stat } from "node:fs/promises";
import { extname } from "node:path";
import { PostNitroClient } from "../lib/client.js";
import { resolveApiKey } from "../lib/config-store.js";
import { printResult, action } from "../lib/output.js";

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
};
const MAX_BYTES = 10 * 1024 * 1024;

export function registerMediaCommands(program: Command): void {
  const media = program.command("media").description("Pictures in the workspace's media library (v3 keys only)");

  media
    .command("upload <file>")
    .description(
      "Keep a picture with no public link in the workspace's media library; its url goes in a slide's image or background_image. " +
        "PNG, JPEG, GIF, WebP or AVIF, 10 MB at most. A picture already at a public https link needs no upload."
    )
    .action(
      action(async (file: string, _opts, cmd: Command) => {
        const contentType = TYPES[extname(file).toLowerCase()];
        if (!contentType) throw new Error(`${file}: a .png, .jpg, .gif, .webp or .avif picture.`);
        const { size } = await stat(file);
        if (size > MAX_BYTES) throw new Error(`${file} is ${(size / 1024 / 1024).toFixed(1)} MB; 10 MB at most.`);
        const client = new PostNitroClient(await resolveApiKey(cmd.optsWithGlobals().apiKey));
        const response = await client.uploadMedia(new Uint8Array(await readFile(file)), contentType);
        printResult({ success: true, media: response.data.media });
      })
    );

  media
    .command("list")
    .description("List the media library, newest first, with how much of the plan's storage is used (bytes)")
    .option("--type <type>", "Only one kind: image, vector, audio or video")
    .option("--page <n>", "Page number", "1")
    .option("--limit <n>", "Results per page (max 100)", "20")
    .action(
      action(async (opts, cmd: Command) => {
        const client = new PostNitroClient(await resolveApiKey(cmd.optsWithGlobals().apiKey));
        const page = Number(opts.page);
        const limit = Number(opts.limit);
        const { media: files, total, storage } = (await client.listMedia(page, limit, opts.type)).data;
        printResult({ media: files, total, storage, page, limit });
      })
    );

  media
    .command("delete <id>")
    .description("Delete a file to free storage (can't be undone). Refused while a scheduled post uses it, or a post, template or brand shows it")
    .option("--force", "Delete it even though posts, templates or brands show it, leaving them without it")
    .option("--yes", "Confirm the destructive action (required — otherwise the command refuses to run)", false)
    .action(
      action(async (id: string, opts, cmd: Command) => {
        if (!opts.yes) throw new Error("Refusing to delete a file without --yes. Pass --yes to confirm.");
        const client = new PostNitroClient(await resolveApiKey(cmd.optsWithGlobals().apiKey));
        const response = await client.deleteMedia(id, Boolean(opts.force));
        printResult({ success: true, id, storage: response.data.storage });
      })
    );
}
