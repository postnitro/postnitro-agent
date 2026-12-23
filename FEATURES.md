# Features

What the PostNitro CLI can do.

## Carousel creation
- **AI generation** from a topic (`--type text`), an article URL (`--type article`), or an X post URL (`--type x`), with optional `--instructions`.
- **Import your own slides** from a file (`--file`) or inline JSON (`--slides`) — a bare array or `{ "slides": [...] }`.
- **`carousel import-template`** prints the authoritative slide schema and rules.
- **Infographic slides** with multi-column `layoutConfig` (up to 3 columns).
- **PDF, PNG, or DESIGN** output (`--response-type`). `DESIGN` skips rendering and just creates the editable design (returns `designId` + `editorUrl`, no file).

## Single-image posts
- **`image generate` / `image import`** create a single-image post (mirrors the `carousel` commands). Import takes **one slide object** (not an array) via `--slide`/`--file`.
- **`image import-template`** prints the authoritative image-slide schema.

## Video posts
- **`video generate` / `video import`** create a video whose slides are its scenes. Import takes the **same slide array** as a carousel.
- **Animated by default**, and as long as its motion takes: no length to set. The output's `duration` gives it. Longer than the plan allows (2:00 on Starter, up to 10:00 on Team+, Agency and Enterprise), the MP4 fails, but the error names the kept design to shorten in the editor.
- **`--motion-style <name|id>`** picks a built-in style (`clean`, `bold`, …; `none` keeps it still) or a saved one; **`--sequence <id>`** puts a saved sequence on every scene; **`--background-music-id <id>`** plays a track under it (`--audio-id` still works), at **`--background-music-volume <0-100>`**.
- **An AI voiceover** (`--voiceover`, `--voice`, `--voice-tone`, `--no-captions`): the AI writes a line for every scene and records it, with captions, from the plan's AI tokens, not API credits.
- **MP4 or DESIGN only** (`--response-type`) — `PDF`/`PNG` are rejected for a video, and `MP4` is rejected for other post types. Defaults to `DESIGN`.
- **`video import-template`** prints the scene rules and motion settings.

## Motion
- **`motion styles`** lists the built-in styles and the workspace's saved ones; **`motion sequences`** the saved sequences — the ids `--motion-style` and `--sequence` take.

## Reading & editing posts
- **`post get <embedPostId>`** reads a post made through the API in the shape import takes, with its brand.
- **`post edit <embedPostId>`** replaces all its slides in place (`--file`, which takes `post get`'s output, or `--slides`), keeping its `designId`, so a scheduled post shows the edit. Free on a v3 key, 1 credit per slide on a v2 key.

## v3 designs (on a v3 key)
- **The same commands make designs in PostNitro's v3 editor** when the key is a v3 one, with `--theme`, `--aspect-ratio` and `--slide-count`; no template, brand or preset needed.
- **`postnitro v3`** makes a design from slides or with Nitro AI, reads and writes its slides as HTML (`v3 get --out`, `v3 write --from`), runs the editor's commands (`v3 run`), exports a PDF, PNGs or an MP4 (`v3 export`), and makes and schedules in one step.
- **`template create | get | update | duplicate | delete`** give each client its own look.
- **`media upload | list | delete`** keep pictures with no public link, and show the plan's storage.

## Audio
- **`audio list`** returns the workspace's audio tracks with the IDs used by `--background-music-id` and a reel's `postSettings.backgroundMusicId`.
- **`audio delete <id> --yes`** removes a track and its stored file; refused while a scheduled post still uses it.
- Uploading is done in the PostNitro app — the CLI lists and deletes only.

## AI image generation (opt-in)
- **`--generate-images`** on any generate/import command (and `generate-and-schedule`) generates AI images and bakes them into the design before rendering.
- Tune with **`--image-placement`** (`auto`/`background`/`in-line`), **`--image-strategy`** (`strategic`/`all`), and **`--image-context`**.
- Best-effort: `--wait` surfaces the `GENERATE_IMAGES` step as `imageGeneration`. Uses the org's separate AI-image quota (not what the post itself costs); unavailable on the free plan.

## Async handling
- **`--wait`** polls generation/import to completion and returns the final output — including the `designId` and `editorUrl` — in a single call.
- Manual tracking via **`carousel`/`image`/`video status <embedPostId>`** (step logs) and **`carousel`/`image`/`video output <embedPostId>`**.

## Brand kits
- **List / get / create / update** brand kits (logo, name, handle stamped on carousels).
- Create from individual flags (`--name/--handle/--image`), inline JSON (`--data`), or a file (`--file`).
- Toggle rendered elements with `--no-show-name`, `--no-show-handle`, `--no-show-image`.

## Scheduling
- **Create scheduled posts or drafts** (`--status SCHEDULED|DRAFT`) for **LinkedIn, Instagram, TikTok, Threads, Facebook Pages, and Pinterest**.
- Per-platform settings via JSON flags (see [PLATFORM_SETTINGS.md](PLATFORM_SETTINGS.md)).
- Platform-keyed captions (`--post-content`) with automatic hashtag extraction.
- **List / get / update / delete** scheduled posts. `schedule list --accounts <id,id>` keeps the posts that target those accounts.
- **See how published posts perform** — `--with-analytics` on `schedule list` and `schedule get` adds each account's latest analytics as `analytics`: its tracking status and the post's lifetime totals from the newest daily snapshot (impressions, reach, reactions, comments, …). Latest numbers only, not a trend. LinkedIn and Pinterest only. A `null` metric means the platform doesn't report it, not zero; `analytics` is `null` for a post that isn't published yet. On a plan without analytics the read fails with 403 `plan_not_supported`; without the flag it works as before.
- **One-shot create + schedule** — `generate-and-schedule` (AI-generated) and `import-and-schedule` (your own content) create and schedule in one command; both take `--post-type CAROUSEL|IMAGE|VIDEO` and the AI-image flags. On scheduling failure they return the `designId` so you can retry without re-creating.

## Discovery & defaults
- **List** templates, brands, presets, and social accounts.
- **Save defaults** (template/brand/preset/response-type) so create calls omit the IDs.
- **Auto-select** when a workspace has exactly one candidate.

## Built for AI agents & scripts
- **JSON everywhere:** success → JSON on stdout (exit 0); failure → JSON on stderr (exit 1).
- **No interactive prompts** — destructive actions require an explicit `--yes`.
- **Inline JSON** options that override `--file`, so agents don't need temp files.
- **Local validation** of inline JSON and required fields before any network call.
- **Distributable as a skill/plugin** — see [SKILL.md](SKILL.md).

## Configuration
- API key via `--api-key`, `POSTNITRO_API_KEY`, or saved config (`postnitro auth set-key`).
- Config location override via `POSTNITRO_CONFIG_DIR`.
