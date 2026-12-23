import { Command, Option } from "commander";
import { PostNitroClient, extractDesignId } from "./client.js";
import { getDefaults, resolveApiKey, resolveGenerationDefaults } from "./config-store.js";
import { printResult, action } from "./output.js";
import type {
  PostOutputData,
  PostStatusData,
  GenerateImagesConfig,
  ImagePlacement,
  ImageStrategy,
  VideoSettings,
  VideoResponseType,
} from "./types.js";

/** Builds an authenticated client from the command's global options, returning the resolved key too. */
export async function clientFor(cmd: Command): Promise<{ apiKey: string; client: PostNitroClient }> {
  const globals = cmd.optsWithGlobals();
  const apiKey = await resolveApiKey(globals.apiKey);
  return { apiKey, client: new PostNitroClient(apiKey) };
}

/** Resolves templateId/brandId/(presetId)/responseType from flags, saved defaults, or single-candidate auto-select. */
export async function resolveDefaultsFor(
  client: PostNitroClient,
  apiKey: string,
  params: { templateId?: string; brandId?: string; presetId?: string; responseType?: string },
  requirePreset: boolean
) {
  const v3 = (await client.keyVersion()) === 3;
  return resolveGenerationDefaults(
    apiKey,
    params,
    {
      templates: async () => (await client.listTemplates(1, 2)).data.templates.map((t) => ({ id: t.id, label: t.name })),
      brands: async () => (await client.listBrands(1, 2)).data.brands.map((b) => ({ id: b.id, label: b.name })),
      presets: async () =>
        (await client.listAiPresets(1, 2)).data.presets.map((p) => ({ id: p.id, label: `${p.socialPlatform}/${p.tone}` })),
    },
    { requirePreset, v3 }
  );
}

/**
 * Builds the standard output summary printed by generate/import (and `output`).
 * Render fields (type/mimeType/data) are present for PDF, PNG, and MP4 — DESIGN omits them.
 */
export function summarizeOutput(data: PostOutputData): Record<string, unknown> {
  const { result, embedPost } = data;
  const summary: Record<string, unknown> = {
    embedPostId: embedPost.id,
    status: embedPost.status,
    postType: embedPost.postType,
    responseType: embedPost.responseType,
    creditsUsed: embedPost.credits,
    designId: extractDesignId(data),
    name: result.name,
    aspectRatio: result.size?.id ?? null,
    editorUrl: result.editorUrl ?? null,
  };
  if (result.type !== undefined) summary.outputType = result.type;
  if (result.mimeType !== undefined) summary.mimeType = result.mimeType;
  if (result.data !== undefined) summary.data = result.data;
  if (typeof result.duration === "number") summary.duration = result.duration;
  return summary;
}

function normalizeImagePlacement(value: string): ImagePlacement {
  const v = value.toLowerCase();
  if (v !== "auto" && v !== "background" && v !== "in-line") {
    throw new Error(`Invalid --image-placement "${value}". Must be auto, background, or in-line.`);
  }
  return v as ImagePlacement;
}

function normalizeImageStrategy(value: string): ImageStrategy {
  const v = value.toLowerCase();
  if (v !== "strategic" && v !== "all") {
    throw new Error(`Invalid --image-strategy "${value}". Must be strategic or all.`);
  }
  return v as ImageStrategy;
}

/** Adds the opt-in AI-image-generation flags to a generate/import command, and v3's --theme. */
export function addImageGenerationOptions(command: Command, { edit = false }: { edit?: boolean } = {}): Command {
  if (!edit) {
    command.option(
      "--aspect-ratio <ratio>",
      "v3 keys only: the post's aspect ratio, over the template's (1:1, 4:5, 3:4, 2:3, 9:16, 4:3, 16:9; 9:16 for a story or reel). Default: the template's, or 4:5"
    );
  }
  return command
    .option("--theme <json>", "v3 keys only: colours and fonts over the template's and brand's, as JSON or @file.json, e.g. '{\"colors\":{\"primary\":\"#076C5C\"},\"fonts\":{\"heading\":\"Poppins\"}}'")
    .option("--generate-images", "Generate AI images and bake them into the post (requires --image-context; best-effort, uses the org's AI-image quota)", false)
    .option("--image-context <text>", "Visual brief guiding the AI image prompts — REQUIRED when generating images")
    .option("--image-placement <mode>", "AI image placement: auto | background | in-line (implies --generate-images)")
    .option("--image-strategy <mode>", "Which slides get AI images: strategic (~50%) | all (implies --generate-images)");
}

/**
 * Builds the `generateImages` request object from CLI options, or `undefined` when the
 * feature wasn't opted into. Any image flag (or `--generate-images`) counts as opt-in.
 * `--image-context` is required on opt-in (a specific visual brief yields far better
 * images than none); the two enums are validated client-side so bad input fails early.
 */
export function resolveGenerateImages(opts: Record<string, any>): GenerateImagesConfig | undefined {
  const optedIn =
    opts.generateImages === true ||
    opts.imagePlacement !== undefined ||
    opts.imageStrategy !== undefined ||
    opts.imageContext !== undefined;
  if (!optedIn) return undefined;

  const context = typeof opts.imageContext === "string" ? opts.imageContext.trim() : "";
  if (!context) {
    throw new Error(
      'AI image generation requires --image-context: a short visual brief for the images ' +
        '(e.g. "upbeat and professional, product-focused").'
    );
  }

  const config: GenerateImagesConfig = { context };
  if (opts.imagePlacement !== undefined) config.imagePlacement = normalizeImagePlacement(opts.imagePlacement);
  if (opts.imageStrategy !== undefined) config.imageStrategy = normalizeImageStrategy(opts.imageStrategy);
  return config;
}

// ============================================================
// Video posts
// ============================================================

/** The narrator's voices and tones, the editor's: a voiceover is chosen by them, the AI writing it. */
export const VOICES = ["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer", "verse"];
const MAX_TONE_CHARS = 80;

/**
 * Adds the video flags to a video generate/import command, or an edit. All are
 * optional: a video is animated without them, and runs as long as its motion
 * and narration take. `--video-duration` is still taken, so scripts that pass it
 * keep working, but it's hidden and never sent; `--audio-id` is the older name of
 * `--background-music-id`.
 */
export function addVideoOptions(command: Command): Command {
  return command
    .option(
      "--motion-style <name-or-id>",
      "How every scene moves: a built-in style's name (clean, bold, ...; none keeps it still) or a saved style's id — see `postnitro motion styles`. Default: the template's own motion, else clean"
    )
    .option("--sequence <id>", "A saved sequence's id: its animations on every scene, over the style — see `postnitro motion sequences`")
    .option("--background-music-id <id>", "Media ID of an audio track to play under the video — an ID, not a URL (see `postnitro audio list`)")
    .option("--background-music-volume <percent>", "The music's volume, 0 to 100 (default 100); lowered to 30% under narration")
    .option("--audio-id <id>", "The older name of --background-music-id, still taken")
    .option("--voiceover", "Add an AI voiceover: the AI writes a line for every scene and records it. Costs the plan's AI tokens, not API credits")
    .option("--no-voiceover", "On an edit: take the video's narration off")
    .option("--voice <name>", `The voiceover's voice: ${VOICES.join(", ")} (default coral). Implies --voiceover`)
    .option("--voice-tone <tone>", "The voiceover's tone: upbeat (default), calm, professional, storyteller, or your own words, up to 80 characters. Implies --voiceover")
    .addOption(new Option("--captions", "Show the voiceover's words as captions (the default)").hideHelp())
    .option("--no-captions", "Hide the voiceover's captions")
    .addOption(new Option("--video-duration <seconds>", "No longer used: a video runs as long as its motion takes").hideHelp());
}

/** A flag's value, trimmed; given but empty is an error, so a typo'd variable doesn't pass as "no style". */
function flagValue(value: unknown, flag: string): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = String(value).trim();
  if (!trimmed) throw new Error(`${flag} needs a value.`);
  return trimmed;
}

/**
 * Builds `videoSettings` from the video flags, or `undefined` when none was given. The music
 * goes under its new name whichever flag named it, and a voiceover is asked for by any of its
 * flags; the API fills in what's left out.
 */
export function resolveVideoSettings(opts: Record<string, any>): VideoSettings | undefined {
  const motionStyle = flagValue(opts.motionStyle, "--motion-style");
  const sequenceId = flagValue(opts.sequence, "--sequence");
  const musicId = flagValue(opts.backgroundMusicId, "--background-music-id");
  const olderId = flagValue(opts.audioId, "--audio-id");
  if (musicId && olderId) throw new Error("Give --background-music-id, or --audio-id, its older name, not both.");
  const backgroundMusicId = musicId ?? olderId;

  let backgroundMusicVolume: number | undefined;
  if (opts.backgroundMusicVolume !== undefined) {
    backgroundMusicVolume = Number(opts.backgroundMusicVolume);
    if (!Number.isFinite(backgroundMusicVolume) || backgroundMusicVolume < 0 || backgroundMusicVolume > 100) {
      throw new Error(`Invalid --background-music-volume "${opts.backgroundMusicVolume}". Must be 0 to 100, its volume in percent.`);
    }
  }

  const voice = flagValue(opts.voice, "--voice");
  if (voice && !VOICES.includes(voice)) throw new Error(`Invalid --voice "${voice}". Must be one of: ${VOICES.join(", ")}.`);
  const tone = flagValue(opts.voiceTone, "--voice-tone");
  if (tone && tone.length > MAX_TONE_CHARS) throw new Error(`--voice-tone is up to ${MAX_TONE_CHARS} characters.`);
  const captions = typeof opts.captions === "boolean" ? opts.captions : undefined;
  const asksVoice = opts.voiceover === true || Boolean(voice) || Boolean(tone) || captions !== undefined;
  if (opts.voiceover === false && asksVoice) throw new Error("--no-voiceover takes the narration off: it goes with no other voiceover flag.");
  const voiceover = opts.voiceover === false
    ? false
    : asksVoice
      ? { ...(voice ? { voice } : {}), ...(tone ? { tone } : {}), ...(captions !== undefined ? { captions } : {}) }
      : undefined;

  const settings: VideoSettings = {
    ...(motionStyle ? { motionStyle } : {}),
    ...(sequenceId ? { sequenceId } : {}),
    ...(backgroundMusicId ? { backgroundMusicId } : {}),
    ...(backgroundMusicVolume !== undefined ? { backgroundMusicVolume } : {}),
    ...(voiceover !== undefined ? { voiceover } : {}),
  };
  return Object.keys(settings).length ? settings : undefined;
}

/**
 * Resolves the output format for a video command. A video only accepts MP4 or
 * DESIGN, so: an explicit flag wins (and PDF/PNG is an error, since it can't be
 * honored); otherwise a compatible saved default is used; otherwise DESIGN.
 *
 * A saved PDF/PNG default — likely left over from carousel work — is coerced to
 * DESIGN with a note rather than failing a call the user never pointed at that
 * format. The note is only emitted for a real saved default, not for the CLI's own
 * fallback, so a plain `video generate` stays quiet.
 */
export function resolveVideoResponseType(
  requested: string | undefined,
  savedDefault: string | undefined
): { responseType: VideoResponseType; note?: string } {
  if (requested !== undefined) {
    const value = String(requested).toUpperCase();
    if (value !== "MP4" && value !== "DESIGN") {
      throw new Error(
        `Invalid --response-type "${requested}" for a video. Use MP4 to render the video, or DESIGN to skip rendering.`
      );
    }
    return { responseType: value as VideoResponseType };
  }

  if (savedDefault === undefined) {
    return { responseType: "DESIGN" };
  }

  const saved = String(savedDefault).toUpperCase();
  if (saved === "MP4" || saved === "DESIGN") {
    return { responseType: saved as VideoResponseType };
  }

  return {
    responseType: "DESIGN",
    note: `Saved default response type "${savedDefault}" doesn't apply to videos — used DESIGN. Pass --response-type MP4 to render the video file.`,
  };
}

/**
 * Video output format resolved against the *saved* defaults rather than the merged
 * ones, so the CLI's own PDF fallback (which no video can use) never leaks in.
 */
export async function resolveVideoOutput(
  apiKey: string,
  requested: string | undefined
): Promise<{ responseType: VideoResponseType; note?: string }> {
  const saved = await getDefaults(apiKey);
  return resolveVideoResponseType(requested, saved?.responseType);
}

/** Pulls the best-effort `GENERATE_IMAGES` job-log step from a status response, if present. */
export function extractImageGenerationStep(
  status: PostStatusData
): { step: string; status: string; message: string } | undefined {
  const step = status.logs.find((l) => l.step === "GENERATE_IMAGES");
  return step ? { step: step.step, status: step.status, message: step.message } : undefined;
}

/**
 * Polls to completion, fetches output, and prints the standard summary — including the
 * best-effort `imageGeneration` step when AI image generation ran (so a COMPLETED post
 * with a FAILED image step is visible, e.g. free plan / over quota).
 */
export async function waitAndPrint(
  client: PostNitroClient,
  embedPostId: string,
  extra: Record<string, unknown> = {}
): Promise<void> {
  const finalStatus = await client.pollUntilComplete(embedPostId);
  const output = await client.getPostOutput(embedPostId);
  const imageGeneration = extractImageGenerationStep(finalStatus.data);
  printResult({
    success: true,
    ...summarizeOutput(output.data),
    ...(imageGeneration ? { imageGeneration } : {}),
    ...extra,
  });
}

/**
 * Registers shared `status`/`output` inspection subcommands on a post command group
 * (carousel, image, video, design). `label` names what they inspect.
 */
export function registerPostInspectionCommands(group: Command, noun: string, label = `${noun} post`): void {
  group
    .command("status <embedPostId>")
    .description(`Check generation status and processing logs for a ${label}`)
    .action(
      action(async (embedPostId: string, _opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        const response = await client.getPostStatus(embedPostId);
        printResult({
          embedPostId: response.data.embedPostId,
          status: response.data.embedPost.status,
          createdAt: response.data.embedPost.createdAt,
          updatedAt: response.data.embedPost.updatedAt,
          logs: response.data.logs.map((l) => ({ step: l.step, status: l.status, message: l.message, timestamp: l.timestamp })),
        });
      })
    );

  group
    .command("output <embedPostId>")
    .description(`Retrieve the generated output for a completed ${label}`)
    .action(
      action(async (embedPostId: string, _opts, cmd: Command) => {
        const { client } = await clientFor(cmd);
        const response = await client.getPostOutput(embedPostId);
        printResult(summarizeOutput(response.data));
      })
    );
}
