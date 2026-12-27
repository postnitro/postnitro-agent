import { readFile } from "node:fs/promises";
import type { ThemeInput, V3Extras } from "./types.js";

/**
 * v3 keys (keys made for PostNitro's v3 editor): what only they take. A v2 key is refused them by the API.
 * `--theme` is JSON, inline or `@path` to a file: {"colors":{"primary":"#076C5C"},"fonts":{"heading":"Poppins"}}.
 */
export async function parseTheme(value: string | undefined, flag = "--theme"): Promise<ThemeInput | null | undefined> {
  if (value === undefined) return undefined;
  const text = value.startsWith("@") ? await readFile(value.slice(1), "utf-8") : value;
  if (text.trim() === "null") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    throw new Error(`${flag} must be JSON (or @file.json): ${(e as Error).message}`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${flag} must be an object: {"colors":{...},"fonts":{...}}`);
  }
  return parsed as ThemeInput;
}

const RATIOS = ["1:1", "4:5", "3:4", "2:3", "9:16", "4:3", "16:9"] as const;

/** The most slides a v3 design has on the plans with the API, as the web app has it. */
export const MAX_V3_SLIDES = 50;

/** `theme` and, for generate, `slideCount` from a command's options, sent only when given. */
export async function v3Extras(opts: Record<string, any>): Promise<V3Extras> {
  const theme = await parseTheme(opts.theme);
  const extras: V3Extras = {};
  if (theme) extras.theme = theme;
  if (opts.aspectRatio !== undefined) {
    const ratio = String(opts.aspectRatio).replace(/\s+/g, "");
    if (!(RATIOS as readonly string[]).includes(ratio)) throw new Error(`--aspect-ratio must be one of ${RATIOS.join(", ")}, not "${opts.aspectRatio}".`);
    extras.aspectRatio = ratio as V3Extras["aspectRatio"];
  }
  if (opts.slideCount !== undefined) {
    const count = Number(opts.slideCount);
    if (!Number.isInteger(count) || count < 1 || count > MAX_V3_SLIDES) throw new Error(`--slide-count must be a whole number from 1 to ${MAX_V3_SLIDES}, not "${opts.slideCount}".`);
    extras.slideCount = count;
  }
  return extras;
}
