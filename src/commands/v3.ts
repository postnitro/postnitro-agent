import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Command } from "commander";
import type { PostNitroClient } from "../lib/client.js";
import { PostNitroApiError } from "../lib/client.js";
import { clientFor } from "../lib/generation.js";
import { action, failWith, printResult } from "../lib/output.js";
import { addScheduleJsonOptions, resolveScheduleBody } from "../lib/schedule-input.js";
import { deriveDocumentTitle, scheduleWarnings } from "../lib/schedule-warnings.js";
import { v3Extras } from "../lib/v3.js";
import type { ScheduledPostRequest, V3Export, V3Read, V3SlideWrite } from "../lib/types.js";

/**
 * `postnitro v3`: PostNitro's v3 editor through the Embed API's /v3 routes (v3 keys only). A design is made from
 * slides or by Nitro AI, read as HTML, its slides written back, the editor's commands run on it, and exported.
 * `get --out dir` then `write --from dir` is the round trip: edit the HTML files, write back only what changed.
 */

const V3_ONLY = "v3 keys only";
const MANIFEST = "design.json";
const POST_TYPES = ["CAROUSEL", "IMAGE", "VIDEO"];

/** What `get --out` leaves beside the slides' HTML, for `write --from` to know the revision and each file's slide. */
interface Manifest {
  id: string;
  revision: number;
  editorUrl?: string;
  slides: Array<{ id: string; number: number; file: string; sha256: string }>;
}

const collect = (value: string, previous: string[] = []) => [...previous, value];
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** JSON given inline or as `@path` to a file. */
async function jsonArg(value: string, flag: string): Promise<unknown> {
  const text = value.startsWith("@") ? await readFile(value.slice(1), "utf-8") : value;
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`${flag} must be JSON (or @file.json): ${(e as Error).message}`);
  }
}

function postTypeOf(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const type = String(value).toUpperCase();
  if (!POST_TYPES.includes(type)) throw new Error(`--post-type must be carousel, image or video, not "${value}".`);
  return type;
}

/** `1080x1350` as `{ w, h }`. */
function sizeOf(value: string | undefined): { w: number; h: number } | undefined {
  if (value === undefined) return undefined;
  const match = /^\s*(\d+)\s*[x×]\s*(\d+)\s*$/i.exec(value);
  if (!match) throw new Error(`--size must be WIDTHxHEIGHT in pixels, like 1080x1350, not "${value}".`);
  return { w: Number(match[1]), h: Number(match[2]) };
}

function revisionOf(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const revision = Number(value);
  if (!Number.isInteger(revision) || revision < 0) throw new Error(`--revision must be a whole number, not "${value}".`);
  return revision;
}

/** What make and generate share: the template, brand, name, size or ratio, theme and tracking id. */
async function designFields(opts: Record<string, any>): Promise<Record<string, unknown>> {
  if (opts.size !== undefined && opts.aspectRatio !== undefined) throw new Error("Give --size or --aspect-ratio, not both.");
  const fields: Record<string, unknown> = { ...(await v3Extras(opts)) };
  const postType = postTypeOf(opts.postType);
  if (postType) fields.postType = postType;
  if (opts.templateId) fields.templateId = opts.templateId;
  // --no-brand makes `brand` false: a design without a brand. Left out, the workspace's default brand.
  if (opts.brand === false) fields.brandId = null;
  else if (opts.brandId) fields.brandId = opts.brandId;
  if (opts.name) fields.name = opts.name;
  const size = sizeOf(opts.size);
  if (size) fields.size = size;
  if (opts.requestorId) fields.requestorId = opts.requestorId;
  return fields;
}

/** Nitro AI's post: the design's fields and what to write. */
async function generateBody(opts: Record<string, any>): Promise<Record<string, unknown>> {
  const type = String(opts.type).toLowerCase();
  if (!["text", "article", "x"].includes(type)) throw new Error(`--type must be text, article or x, not "${opts.type}".`);
  const body: Record<string, unknown> = {
    ...(await designFields(opts)),
    aiGeneration: { type, context: opts.context, ...(opts.instructions ? { instructions: opts.instructions } : {}) },
  };
  if (opts.presetId) body.presetId = opts.presetId;
  return body;
}

function addGenerateOptions(command: Command): Command {
  return addDesignOptions(command)
    .requiredOption("--context <text>", "What the post is about: text, or an article's or X post's link (see --type)")
    .option("--type <type>", "text | article | x", "text")
    .option("--instructions <text>", "How to write it")
    .option("--preset-id <id>", "An AI preset: its platform, tone, audience, language and slide count")
    .option("--slide-count <n>", "How many slides (1 to 20; 5 by default)");
}

function addDesignOptions(command: Command): Command {
  return command
    .option("--post-type <type>", "carousel | image | video; needed without --template-id")
    .option("--template-id <id>", "A template from `v3 templates` (a classic editor one works too, in its look)")
    .option("--brand-id <id>", "The brand; left out, the workspace's default brand")
    .option("--no-brand", "No brand on the design")
    .option("--name <name>", "The design's name; left out, the first slide's headline")
    .option("--size <WxH>", "Its size in pixels, like 1080x1350")
    .option("--aspect-ratio <ratio>", "1:1 | 4:5 | 3:4 | 2:3 | 9:16 | 4:3 | 16:9, over the template's (instead of --size)")
    .option("--theme <json>", "Colours and fonts over the template's, as JSON or @file.json")
    .option("--requestor-id <id>", "Your own id for the request, kept on its record");
}

/** The slides' HTML written to `dir`, one file a slide, with the manifest `write --from` reads. */
async function writeOut(dir: string, read: V3Read): Promise<Manifest> {
  await mkdir(dir, { recursive: true });
  const manifest: Manifest = { id: read.design.id, revision: read.design.revision, editorUrl: read.design.editorUrl, slides: [] };
  for (const slide of read.slides) {
    if (typeof slide.html !== "string") continue;
    const file = `slide-${slide.number}.html`;
    await writeFile(join(dir, file), slide.html);
    manifest.slides.push({ id: slide.id, number: slide.number, file, sha256: sha256(slide.html) });
  }
  await writeFile(join(dir, MANIFEST), JSON.stringify(manifest, null, 2) + "\n");
  return manifest;
}

/** From a folder `get --out` wrote: the slides whose HTML was changed, and new `slide-*.html` files added at the end. */
async function changedIn(dir: string): Promise<{ manifest: Manifest; slides: V3SlideWrite[]; files: string[]; added: string[] }> {
  let manifest: Manifest;
  try {
    manifest = JSON.parse(await readFile(join(dir, MANIFEST), "utf-8")) as Manifest;
  } catch (e) {
    throw new Error(`--from needs a folder \`v3 get ID --out ${dir}\` wrote (its ${MANIFEST}): ${(e as Error).message}`);
  }
  const slides: V3SlideWrite[] = [];
  const files: string[] = [];
  const known = new Set(manifest.slides.map((s) => s.file));
  for (const slide of manifest.slides) {
    let html: string;
    try {
      html = await readFile(join(dir, slide.file), "utf-8");
    } catch {
      continue; // a file taken away leaves its slide as it is: delete slides with `v3 run` and delete_slides
    }
    if (sha256(html) === slide.sha256) continue;
    slides.push({ slide: slide.id, html });
    files.push(slide.file);
  }
  const added = (await readdir(dir))
    .filter((name) => /^slide-.+\.html$/i.test(name) && !known.has(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (const file of added) {
    slides.push({ html: await readFile(join(dir, file), "utf-8") });
    files.push(file);
  }
  return { manifest, slides, files, added };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** An MP4's progress, asked every few seconds until it ends; progress goes to stderr, so stdout stays JSON. */
async function waitForVideo(client: PostNitroClient, id: string, started: V3Export, timeoutSeconds: number): Promise<V3Export> {
  const embedPostId = started.embedPostId;
  if (!embedPostId) throw new Error("The export didn't say which request to follow (no embedPostId).");
  const deadline = Date.now() + timeoutSeconds * 1000;
  let last = "";
  while (Date.now() < deadline) {
    await sleep(4000);
    const status = await client.v3ExportStatus(id, embedPostId);
    const line = status.progress !== undefined ? `${status.status} ${Math.round(Number(status.progress) * 100)}%` : String(status.status);
    if (line !== last) process.stderr.write(`postnitro: the video is ${line}\n`);
    last = line;
    if (status.status === "done" || status.status === "failed" || status.status === "too_long" || status.status === "expired") {
      return { ...status, embedPostId };
    }
  }
  return { status: "waiting", embedPostId, message: `Still rendering after ${timeoutSeconds} seconds. Ask again with: postnitro v3 export-status ${id} ${embedPostId}` };
}

async function download(url: string, path: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The file couldn't be downloaded (${response.status}) from ${url}`);
  await writeFile(path, new Uint8Array(await response.arrayBuffer()));
  return path;
}

export function registerV3Commands(program: Command): void {
  const v3 = program
    .command("v3")
    .description(`Designs in PostNitro's v3 editor: make, read as HTML, write, run commands, export (${V3_ONLY})`);

  addDesignOptions(
    v3
      .command("create")
      .description("Make a design from your slides, or the template's slides when none are given (1 credit a slide)")
      .option("--slides <json>", "The slides, as JSON or @file.json: a list, each as an import slide ({heading, …}), a role map ({preset, roles}) or HTML ({html})")
  ).action(
    action(async (opts, cmd: Command) => {
      const { client } = await clientFor(cmd);
      const body = await designFields(opts);
      if (opts.slides !== undefined) {
        const slides = await jsonArg(opts.slides, "--slides");
        body.slides = slides && typeof slides === "object" && !Array.isArray(slides) && "slides" in slides ? (slides as { slides: unknown }).slides : slides;
      }
      printResult(await client.createV3Design(body));
    })
  );

  addGenerateOptions(
    v3.command("generate").description("Nitro AI writes a post on a new design (2 credits a slide)")
  ).action(
    action(async (opts, cmd: Command) => {
      const { client } = await clientFor(cmd);
      printResult(await client.generateV3Design(await generateBody(opts)));
    })
  );

  addScheduleJsonOptions(
    addGenerateOptions(
      v3
        .command("generate-and-schedule")
        .description("Nitro AI writes a post on a new design, then it's scheduled or kept as a draft (2 credits a slide)")
    )
      .requiredOption("--status <status>", "'DRAFT' or 'SCHEDULED'")
      .requiredOption("--scheduled-at <iso>", "ISO-8601 datetime, at least 5 minutes ahead")
      .option("--file <path>", "A JSON file with postContent, selectedAccounts and each platform's settings")
  ).action(
    action(async (opts, cmd: Command) => {
      const { client } = await clientFor(cmd);
      // The schedule's inputs read first, so a mistake in them costs no credits.
      const scheduleBase = await resolveScheduleBody(opts);
      const made = await client.generateV3Design(await generateBody(opts));
      const v3DesignId = made.design.id;
      let linkedinPostSettings = scheduleBase.linkedinPostSettings;
      if (linkedinPostSettings?.postType === "document" && (linkedinPostSettings.postTitle ?? "").trim().length < 5) {
        linkedinPostSettings = { ...linkedinPostSettings, postTitle: deriveDocumentTitle(made.design.name) };
      }
      const { designId: _v2, ...rest } = scheduleBase;
      const request: ScheduledPostRequest = { ...rest, status: opts.status, scheduledAt: opts.scheduledAt, v3DesignId, ...(linkedinPostSettings ? { linkedinPostSettings } : {}) };
      const warnings = scheduleWarnings(request);
      try {
        const scheduled = await client.createScheduledPost(request);
        printResult({
          success: true,
          message: "Post made and scheduled.",
          design: made.design,
          slides: made.slides,
          embedPostId: made.embedPostId,
          credits: made.credits,
          scheduledPostId: scheduled.data.id,
          post: scheduled.data,
          ...(warnings.length ? { warnings } : {}),
        });
      } catch (error) {
        // The post was made (and its credits taken): say which, so scheduling is tried again without making it again.
        const reason = error instanceof PostNitroApiError ? `PostNitro API Error (${error.statusCode}): ${error.message}` : error instanceof Error ? error.message : String(error);
        failWith(
          new Error(
            `The post was made (design "${v3DesignId}", ${made.design.editorUrl}), but scheduling failed: ${reason}. ` +
              `Don't make it again: fix the scheduling inputs and run \`postnitro schedule create --v3-design-id ${v3DesignId}\`.`
          )
        );
      }
    })
  );

  v3.command("get <id>")
    .description("Read a design: its slides' HTML, its outline and theme (free)")
    .option("--view <view>", "html (each slide's HTML) | json (the stored document) | all", "html")
    .option("--slides <list>", "Only these slides' HTML, by number or id: 1,2 or s_3")
    .option("--out <dir>", "Write each slide's HTML to dir/slide-N.html, with design.json for `v3 write --from`")
    .action(
      action(async (id: string, opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        const view = String(opts.view).toLowerCase();
        if (!["html", "json", "all"].includes(view)) throw new Error(`--view must be html, json or all, not "${opts.view}".`);
        if (opts.out && view === "json") throw new Error("--out writes the slides' HTML: use --view html or all.");
        const read = await client.getV3Design(id, { view, slides: opts.slides });
        if (!opts.out) return printResult(read);
        const manifest = await writeOut(opts.out, read);
        const { slides: _html, ...rest } = read;
        printResult({
          ...rest,
          slides: read.slides.map(({ html: _h, ...slide }) => ({ ...slide, file: manifest.slides.find((s) => s.id === slide.id)?.file ?? null })),
          out: opts.out,
          next: `Edit the files, then: postnitro v3 write ${read.design.id} --from ${opts.out}`,
        });
      })
    );

  v3.command("write <id>")
    .description("Write slides as HTML: each replaces a slide, or adds one (1 credit a slide written)")
    .option("--slide <ref>", "The slide to replace, by number or id; repeat it, each with its --html", collect, [])
    .option("--html <file>", "The HTML file for the --slide in the same place; repeat it", collect, [])
    .option("--add <file>", "A new slide's HTML file, added at the end; repeat it", collect, [])
    .option("--from <dir>", "A folder `v3 get --out` wrote: its changed slides, and new slide-*.html files added at the end")
    .option("--revision <n>", "The revision the HTML was read at: refused if the design was saved since (--from uses its own)")
    .option("--requestor-id <id>", "Your own id for the request, kept on its record")
    .action(
      action(async (id: string, opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        const slideRefs: string[] = opts.slide;
        const htmlFiles: string[] = opts.html;
        if (slideRefs.length !== htmlFiles.length) throw new Error(`Give one --html for each --slide (${slideRefs.length} --slide, ${htmlFiles.length} --html).`);
        const slides: V3SlideWrite[] = [];
        let revision = revisionOf(opts.revision);
        let files: string[] = [];
        let added: string[] = [];
        if (opts.from) {
          const found = await changedIn(opts.from);
          if (found.manifest.id !== id) throw new Error(`${opts.from} holds design ${found.manifest.id}, not ${id}.`);
          slides.push(...found.slides);
          files = found.files;
          added = found.added;
          revision ??= found.manifest.revision;
        }
        for (let i = 0; i < slideRefs.length; i++) {
          const ref = slideRefs[i];
          slides.push({ slide: /^\d+$/.test(ref) ? Number(ref) : ref, html: await readFile(htmlFiles[i], "utf-8") });
        }
        for (const file of opts.add as string[]) slides.push({ html: await readFile(file, "utf-8") });
        if (!slides.length) {
          if (opts.from) return printResult({ success: true, written: 0, message: `Nothing changed in ${opts.from}.` });
          throw new Error("Give --slide with --html, --add, or --from.");
        }
        const written = await client.writeV3Slides(id, { slides, ...(revision !== undefined ? { revision } : {}), ...(opts.requestorId ? { requestorId: opts.requestorId } : {}) });
        if (opts.from) {
          // The folder read again, so its manifest has the new revision and the slides as written; a new slide's
          // file is now its slide-N.html, so one by another name is taken away, not added a second time.
          const manifest = await writeOut(opts.from, await client.getV3Design(id, { view: "html" }));
          const kept = new Set(manifest.slides.map((s) => s.file));
          for (const file of added) if (!kept.has(file)) await unlink(join(opts.from, file)).catch(() => undefined);
        }
        printResult({ ...written, ...(files.length ? { files } : {}) });
      })
    );

  v3.command("run <id>")
    .description("Run the editor's commands on a design, saved together or not at all (1 credit; none when nothing changed)")
    .requiredOption("--commands <json>", 'The commands, as JSON or @file.json: [{"name":"set_content","args":{…}}] (see `v3 commands`)')
    .option("--revision <n>", "The revision read: refused if the design was saved since")
    .option("--requestor-id <id>", "Your own id for the request, kept on its record")
    .action(
      action(async (id: string, opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        const parsed = await jsonArg(opts.commands, "--commands");
        const commands = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && Array.isArray((parsed as { commands?: unknown }).commands) ? (parsed as { commands: unknown[] }).commands : [parsed];
        const revision = revisionOf(opts.revision);
        printResult(await client.runV3Commands(id, { commands, ...(revision !== undefined ? { revision } : {}), ...(opts.requestorId ? { requestorId: opts.requestorId } : {}) }));
      })
    );

  v3.command("export <id>")
    .description("Export a design as a PDF, its slides' PNGs in a ZIP, or an MP4 (counts as a download)")
    .requiredOption("--format <format>", "pdf | png | mp4")
    .option("--fps <n>", "An MP4's frames a second: 30 or 60")
    .option("--download <path>", "Save the file here once it's ready")
    .option("--no-wait", "An MP4: answer at once with its embedPostId, for `v3 export-status`")
    .option("--timeout <seconds>", "An MP4: how long to wait for it", "900")
    .option("--requestor-id <id>", "Your own id for the request, kept on its record")
    .action(
      action(async (id: string, opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        const format = String(opts.format).toLowerCase();
        if (!["pdf", "png", "mp4"].includes(format)) throw new Error(`--format must be pdf, png or mp4, not "${opts.format}".`);
        if (opts.fps !== undefined && format !== "mp4") throw new Error("--fps is for an mp4 only.");
        const fps = opts.fps === undefined ? undefined : Number(opts.fps);
        if (fps !== undefined && fps !== 30 && fps !== 60) throw new Error(`--fps must be 30 or 60, not "${opts.fps}".`);
        let result = await client.exportV3Design(id, { format, ...(fps ? { fps } : {}), ...(opts.requestorId ? { requestorId: opts.requestorId } : {}) });
        if (format === "mp4" && opts.wait !== false && result.status !== "done") {
          const timeout = Number(opts.timeout);
          result = { ...result, ...(await waitForVideo(client, id, result, Number.isFinite(timeout) && timeout > 0 ? timeout : 900)) };
        }
        if (opts.download && result.url) result = { ...result, downloaded: await download(result.url, opts.download) };
        printResult(result);
        if (result.status === "failed" || result.status === "too_long" || result.status === "expired") process.exitCode = 1;
      })
    );

  v3.command("export-status <id> <embedPostId>")
    .description("How far an MP4 export has got, and its link once done")
    .option("--download <path>", "Save the file here if it's done")
    .action(
      action(async (id: string, embedPostId: string, opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        let result: V3Export = await client.v3ExportStatus(id, embedPostId);
        if (opts.download && result.url) result = { ...result, downloaded: await download(result.url, opts.download) };
        printResult(result);
      })
    );

  v3.command("list")
    .description("The workspace's v3 designs, newest first")
    .option("--source <source>", "api (made through the API) | editor | ai")
    .option("--page <n>", "Page number", "1")
    .option("--limit <n>", "Results per page (max 100)", "20")
    .action(
      action(async (opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        printResult(await client.listV3Designs({ source: opts.source, page: Number(opts.page), limit: Number(opts.limit) }));
      })
    );

  v3.command("templates")
    .description("The templates the workspace can use: its own, the organization's, then the built-in ones")
    .option("--post-type <type>", "carousel | image | video")
    .option("--page <n>", "Page number", "1")
    .option("--limit <n>", "Results per page (max 100)", "20")
    .action(
      action(async (opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        printResult(await client.listV3Templates({ postType: postTypeOf(opts.postType), page: Number(opts.page), limit: Number(opts.limit) }));
      })
    );

  v3.command("layouts")
    .alias("presets")
    .description("A template's slide layouts (or the built-in set), with the roles a role map can fill")
    .option("--template-id <id>", "The template's layouts")
    .option("--post-type <type>", "The built-in set for carousel | image | video")
    .action(
      action(async (opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        printResult(await client.listV3Presets({ templateId: opts.templateId, postType: postTypeOf(opts.postType) }));
      })
    );

  v3.command("commands")
    .description("The editor's commands `v3 run` takes, each with its arguments as JSON Schema")
    .action(
      action(async (_opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        printResult(await client.listV3Commands());
      })
    );
}
