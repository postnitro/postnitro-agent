import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { SavedResponseType } from "./types.js";

const CONFIG_DIR = process.env.POSTNITRO_CONFIG_DIR || join(homedir(), ".postnitro-cli");

export interface UserDefaults {
  templateId?: string;
  brandId?: string;
  presetId?: string;
  responseType?: SavedResponseType;
  updatedAt: string;
}

/** Validates/uppercases a user-supplied response type. Returns undefined when none was given. */
export function normalizeResponseType(value: string | undefined | null): SavedResponseType | undefined {
  if (value === undefined || value === null) return undefined;
  const upper = value.toUpperCase();
  if (upper !== "PDF" && upper !== "PNG" && upper !== "DESIGN") {
    // MP4 is deliberately excluded: it only applies to video posts, and saving it
    // as a default would break every carousel and image call. The video commands
    // take it per call instead.
    throw new Error(`Invalid response type "${value}". Must be PDF, PNG, or DESIGN (MP4 applies to video posts only — pass it to \`postnitro video\`).`);
  }
  return upper as SavedResponseType;
}

function hashKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex").slice(0, 16);
}

/** Resolves the API key: --api-key flag > POSTNITRO_API_KEY env var > saved config file. */
export async function resolveApiKey(flagValue?: string): Promise<string> {
  if (flagValue) return flagValue;
  if (process.env.POSTNITRO_API_KEY) return process.env.POSTNITRO_API_KEY;

  try {
    const raw = await readFile(join(CONFIG_DIR, "config.json"), "utf-8");
    const parsed = JSON.parse(raw) as { apiKey?: string };
    if (parsed.apiKey) return parsed.apiKey;
  } catch {
    // no saved config
  }

  throw new Error(
    "No API key found. Pass --api-key, set the POSTNITRO_API_KEY environment variable, or run `postnitro auth set-key <key>`."
  );
}

export async function saveApiKey(apiKey: string): Promise<void> {
  await mkdir(CONFIG_DIR, { recursive: true });
  await writeFile(join(CONFIG_DIR, "config.json"), JSON.stringify({ apiKey }, null, 2));
}

export async function clearApiKey(): Promise<void> {
  try {
    await unlink(join(CONFIG_DIR, "config.json"));
  } catch {
    // nothing to clear
  }
}

function defaultsPath(apiKey: string): string {
  return join(CONFIG_DIR, "defaults", `${hashKey(apiKey)}.json`);
}

export async function getDefaults(apiKey: string): Promise<UserDefaults | null> {
  try {
    const raw = await readFile(defaultsPath(apiKey), "utf-8");
    return JSON.parse(raw) as UserDefaults;
  } catch {
    return null;
  }
}

export async function setDefaults(apiKey: string, defaults: Omit<UserDefaults, "updatedAt">): Promise<UserDefaults> {
  const existing = await getDefaults(apiKey);
  const merged: UserDefaults = {
    ...existing,
    ...Object.fromEntries(Object.entries(defaults).filter(([, v]) => v !== undefined)),
    updatedAt: new Date().toISOString(),
  };
  await mkdir(join(CONFIG_DIR, "defaults"), { recursive: true });
  await writeFile(defaultsPath(apiKey), JSON.stringify(merged, null, 2));
  return merged;
}

/**
 * Resolves templateId/brandId/(presetId) from explicit CLI flags, falling back to
 * saved defaults, then to auto-selecting when the workspace has exactly one candidate.
 */
export async function resolveGenerationDefaults(
  apiKey: string,
  params: { templateId?: string; brandId?: string; presetId?: string; responseType?: string },
  fetchCandidates: {
    templates: () => Promise<Array<{ id: string; label: string }>>;
    brands: () => Promise<Array<{ id: string; label: string }>>;
    presets: () => Promise<Array<{ id: string; label: string }>>;
  },
  options: { requirePreset?: boolean; v3?: boolean } = {}
): Promise<{ templateId?: string; brandId?: string; presetId?: string; responseType: SavedResponseType; v3: boolean }> {
  // A v3 key needs neither a template, a brand nor a preset: only what was given or saved is sent.
  const v3 = options.v3 === true;
  const saved = await getDefaults(apiKey);

  let templateId = params.templateId || saved?.templateId;
  let brandId = params.brandId || saved?.brandId;
  let presetId = params.presetId || saved?.presetId;
  // The CLI always sends responseType explicitly (default PDF), so the API's new
  // DESIGN default never applies to us — omitting the flag still yields a rendered file.
  const responseType = normalizeResponseType(params.responseType) ?? saved?.responseType ?? "PDF";

  if (!templateId && !v3) templateId = await autoSelectSingle(fetchCandidates.templates, "templateId", "postnitro template list");
  if (!brandId && !v3) brandId = await autoSelectSingle(fetchCandidates.brands, "brandId", "postnitro brand list");
  if (!presetId && options.requirePreset && !v3) {
    presetId = await autoSelectSingle(fetchCandidates.presets, "presetId", "postnitro preset list");
  }

  return { templateId, brandId, presetId, responseType, v3 };
}

/**
 * Whether to print v2's deprecation line now: once a day (the owner's plan, CL-04), never when
 * POSTNITRO_NO_DEPRECATION=1. Kept in the config folder by date.
 */
export async function deprecationLineDue(): Promise<boolean> {
  if (process.env.POSTNITRO_NO_DEPRECATION === "1") return false;
  const today = new Date().toISOString().slice(0, 10);
  const file = join(CONFIG_DIR, "deprecation.json");
  try {
    const raw = JSON.parse(await readFile(file, "utf-8")) as { shownOn?: string };
    if (raw.shownOn === today) return false;
  } catch {
    // not shown yet
  }
  try {
    await mkdir(CONFIG_DIR, { recursive: true });
    await writeFile(file, JSON.stringify({ shownOn: today }));
  } catch {
    // a read-only home: shown every time rather than never
  }
  return true;
}

async function autoSelectSingle(
  fetchCandidates: () => Promise<Array<{ id: string; label: string }>>,
  fieldName: string,
  listCommand: string
): Promise<string> {
  let candidates: Array<{ id: string; label: string }>;
  try {
    candidates = await fetchCandidates();
  } catch {
    candidates = [];
  }

  if (candidates.length === 1) return candidates[0].id;

  if (candidates.length > 1) {
    const options = candidates.map((c) => `${c.id} (${c.label})`).join(", ");
    throw new Error(
      `Missing --${fieldName.replace(/Id$/, "-id")}. Your workspace has multiple candidates — pass one explicitly or save a default via \`postnitro defaults set\`. Available: ${options}`
    );
  }

  throw new Error(
    `Missing --${fieldName.replace(/Id$/, "-id")}. Provide it or save a default via \`postnitro defaults set\`. Use \`${listCommand}\` to find available IDs.`
  );
}
