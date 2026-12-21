import { readFile } from "node:fs/promises";
import type { ThemeInput } from "./types.js";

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

/** `theme` and, for generate, `slideCount` from a command's options, sent only when given. */
export async function v3Extras(opts: Record<string, any>): Promise<{ theme?: ThemeInput; slideCount?: number }> {
  const theme = await parseTheme(opts.theme);
  const extras: { theme?: ThemeInput; slideCount?: number } = {};
  if (theme) extras.theme = theme;
  if (opts.slideCount !== undefined) {
    const count = Number(opts.slideCount);
    if (!Number.isInteger(count) || count < 1 || count > 20) throw new Error(`--slide-count must be a whole number from 1 to 20, not "${opts.slideCount}".`);
    extras.slideCount = count;
  }
  return extras;
}
