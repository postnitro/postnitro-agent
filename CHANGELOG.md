# Changelog

All notable changes to the PostNitro CLI are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.9.0] - 2026-12-28

Up to 50 slides in a v3 design.

### Changed

- **`--slide-count` takes up to 50** (20 before), the most slides a v3 design has on the plans with the API. A post that long takes about a minute.

### Fixed

- **The README's `v3 generate` and `v3 generate-and-schedule` examples** name a post type. Without one or a template the API refuses them, so they failed when copied.

## [1.8.0] - 2026-12-24

PostNitro v3 (beta): the same commands make designs in the v3 editor on a v3 key, and `postnitro v3` works on them as HTML.

### Added

- **v3 keys.** The CLI learns a key's editor from the API. On a v3 key, `--template-id`, `--brand-id` and `--preset-id` are optional, and generate and import take `--theme` (colours and fonts) and `--aspect-ratio`; generate takes `--slide-count`, `post edit` and `brand create | update` take `--theme`, and slides take `background_color` and `text_color`. `--generate-images` works too, 10 a post at most.
- **`postnitro v3`**: `create` and `generate` a design; `get --out <dir>` and `write --from <dir>` for its slides as HTML; `run` for the editor's commands; `export` to a PDF, PNGs in a ZIP or an MP4, with `--download`; `generate-and-schedule`; and the lists: `list`, `templates`, `layouts`, `commands`.
- **`template create | get | update | duplicate | delete`** for the workspace's own templates. `delete` needs `--yes`.
- **`media upload | list | delete`** for pictures with no public link, and how much of the plan's storage is used. `delete` needs `--yes`.
- **`schedule create --v3-design-id`** schedules a v3 design.
- **`template list`** gives each template's `version` on a v3 key.

### Deprecated

- **v2 keys stop on 1 March 2027.** The API's notice is printed on stderr once a day; `POSTNITRO_NO_DEPRECATION=1` hides it. See [Moving to v3 keys](https://postnitro.ai/docs/embed/api/v3-migration).

### Notes

- v3 keys come with the Creator+ and Team+ plans, and with any paid plan that still has an API credits pack. They use no API credits: imports and edits are free, and what Nitro AI writes takes the plan's AI tokens.

## [1.7.2] - 2026-12-10

Examples for reading a post's analytics.

### Changed

- **Analytics in the examples**: `FEATURES.md` lists `--with-analytics` on `schedule list` and `schedule get`. `examples/EXAMPLES.md` and the agent skill's examples show how last week's posts did, one row per post and account. Docs only; the CLI itself is unchanged.

## [1.7.1] - 2026-12-10

Videos run as long as your plan allows.

### Changed

- **A video runs as long as your plan allows**, not 2:00: from 2:00 on Starter to 10:00 on Team+, Agency and Enterprise. `postnitro video import-template`, the README and the skill say so.

## [1.7.0] - 2026-12-09

See how your published posts perform on LinkedIn and Pinterest.

### Added
- **`--with-analytics`** on `schedule list` and `schedule get` adds each account's latest analytics as `analytics`: its tracking status and the post's lifetime totals from the newest daily snapshot. Latest numbers only, not a trend.
- **Agent skill:** its description now covers checking how published posts perform, with a new pattern (See how last week's posts did), the flag in the quick reference, and a tip. The plugin descriptions mention it too.

### Notes
- Requires the Embed API release with `withAnalytics` on `GET /schedule` and `GET /schedule/:id`.

## [1.6.0] - 2026-11-01

Videos come animated and as long as their motion takes; posts made through the API can be read back and edited in place.

### Added
- **`--motion-style <name|id>`** and **`--sequence <id>`** on `video generate`, `video import`, `generate-and-schedule`, `import-and-schedule` and `post edit`: a built-in style by name (`clean`, `bold`, …; `none` keeps a video still) or a saved style by id, and a saved sequence over it.
- **`motion styles`** and **`motion sequences`** list the built-in and saved styles and the saved sequences, with the ids those flags take.
- **`post get <embedPostId>`** reads a post made through the API in the shape import takes, with its brand.
- **`post edit <embedPostId>`** replaces all its slides in place (`--file`, which takes `post get`'s output, or `--slides`), keeping its `designId`, so a scheduled post shows the edit. `--template-id` and `--brand-id` move it to another template or brand; saved defaults don't apply. 1 credit per slide. With `post status` and `post output` for the edit.
- **`duration`** (seconds) on a video's output.
- **A failed post's kept design**: when `--wait` ends in a failure that left a design behind, such as a video too long for an MP4, the error carries its `designId`, `editorUrl` and `duration`, and the `embedPostId`.
- **`POSTNITRO_API_URL`** points the CLI at another Embed API, such as staging.
- **`--background-music-id <id>`** and **`--background-music-volume <0-100>`** on the video and one-shot commands and `post edit`. The music is lowered to 30% under a voiceover.
- **An AI voiceover**: `--voiceover`, with `--voice <name>` and `--voice-tone <tone>` (each implying it) and `--no-captions`. The AI writes a line for every scene and records it, from the plan's AI tokens, not API credits; best-effort, so the video is made without it when the tokens are used up. `post edit --no-voiceover` takes it off.

### Changed
- **`--audio-id` is the older name of `--background-music-id`** and still works; the CLI sends it as `backgroundMusicId`. A reel's `--post-settings` takes `backgroundMusicId` (or `audioId`).
- **Videos are animated by default** (the template's own motion, else `clean`) and **run as long as their motion takes**, up to 2:00. `--response-type MP4` no longer needs a length, and `--audio-id` no longer needs one either.
- **`--video-duration` is hidden and ignored.** Scripts that still pass it keep working.
- **`--post-settings`** for a reel is its audio, `{"audioId":"..."}`: a reel runs as long as its design. A `videoDuration` in it is ignored by the API.

### Notes
- Requires the Embed API release with motion styles, read and edit (`/motion-style`, `/motion-sequence`, `GET /post/{embedPostId}`, `POST /post/edit`).

## [1.5.0] - 2026-10-07

Adds scheduling to Pinterest boards.

### Added
- **`--pinterest-post-settings <json>`** on `schedule create`, `schedule update`, `generate-and-schedule` and `import-and-schedule`, and as `pinterestPostSettings` in a `--file` schedule body. Fields: `postType` (required) plus optional `title` (max 100 characters) and `link` (http(s) URL). Three post types:
  - `carousel`: a carousel Pin (2–5 slides; a 1-slide design publishes as an image Pin)
  - `image`: a single image Pin
  - `reel`: a video Pin (reel timing via `--post-settings`, as on other platforms)
- **Pinterest boards in `social list`**, under `pinterest` (`accountType: "board"`). Each connected board is its own account; use its ID in `--selected-accounts` and caption it with the `pinterest` key of `--post-content`.
- **Warnings** when a Pinterest `title` exceeds 100 characters (the API rejects it) and when the Pinterest caption exceeds 800 characters (only the first 800 are published as the Pin description).

### Changed
- The no-design warning now covers Pinterest settings as well.
- `PLATFORM_SETTINGS.md`, the README and the skill document the Pinterest settings, with examples, content tips and gotchas.
- The CLI's `--version`, `package-lock.json` and the Claude plugin manifests now report the same version as `package.json`. The plugin manifests also list Facebook and Pinterest.

### Notes
- A design is required to schedule to a Pinterest board, and `pinterestPostSettings` is required whenever a Pinterest board is selected and a design is attached.
- A `carousel` Pin takes 2–5 slides; more than 5 fails at publish time. Any design size works except ultra-wide (wider than 21:9); 2:3 is recommended.
- Requires the Embed API release that accepts `pinterestPostSettings`; earlier API versions reject the field.

## [1.4.1] - 2026-09-29

Adds scheduling to Facebook Pages. First release since 1.3.0 (1.4.0 was not published).

### Added
- **`--facebook-post-settings <json>`** on `schedule create`, `schedule update`, `generate-and-schedule` and `import-and-schedule`, and as `facebookPostSettings` in a `--file` schedule body. Four post types:
  - `carousel`: every slide in one multi-photo post
  - `link_carousel`: swipeable cards (2–10 slides) that all link to `linkUrl`, with optional `callToAction` (e.g. `LEARN_MORE`, `SHOP_NOW`), `showEndCard`, `useSlideTitles` and `useSlideDescriptions`
  - `image`: a single-slide design
  - `reel`: a video, published as a Reel
- **Facebook Pages in `social list`**, under `facebook` (`accountType: "page"`). Use their IDs in `--selected-accounts`, and caption them with the `facebook` key of `--post-content`.
- **Warning** when a `SCHEDULED` `link_carousel` has no `linkUrl`, since the API rejects it.

### Changed
- The no-design warning now covers Facebook settings as well.
- `PLATFORM_SETTINGS.md`, the README and the skill document the Facebook settings, with examples. The skill's content tips and gotchas cover when to use `carousel` versus `link_carousel`.

### Notes
- A design is required to schedule to a Facebook Page.
- Facebook only accepts `link_carousel` card images for links on a domain the Page's business has verified in Meta Business Settings. Use `carousel` for designs linking elsewhere.
- Requires the Embed API release that accepts `facebookPostSettings`; earlier API versions reject the field.

## [1.3.0] - 2026-08-09

Adds video posts (the Embed API's `VIDEO` post type and `MP4` output), the audio commands that resolve an `audioId`, and an account filter on `schedule list`.

### Added
- **Video posts** — `postnitro video generate` / `video import` / `video status` / `video output` / `video import-template`. Slides are **scenes**, so `video import` takes the same slide array as `carousel import`. New flags `--video-duration <seconds>` (the whole video's length: at least 5, under 60 — required when rendering) and `--audio-id <id>` (an audio ID, never a URL).
- **`MP4` response type**, video-only. A video accepts only `MP4` or `DESIGN`; `PDF`/`PNG` are rejected for a video and `MP4` is rejected for the other post types. Video commands default to `DESIGN`, and a saved `PDF`/`PNG` default is treated as `DESIGN` with a note in `warnings` rather than failing the call. `MP4` cannot be stored via `defaults set`, since it would break carousel and image calls.
- **Audio commands** — `postnitro audio list` (the IDs used by `--audio-id` and a reel's `postSettings.audioId`) and `postnitro audio delete <id> --yes`. Uploading is done in the PostNitro app; the CLI lists and deletes only. Deletion is refused while a scheduled post still references the track.
- **`--post-type VIDEO`** on `generate-and-schedule` and `import-and-schedule`, with `--video-duration`/`--audio-id`.
- **`schedule list --accounts <id,id>`** — filter scheduled posts by social account. It filters *posts*, not the accounts within them: a post targeting two platforms is returned when you filter by either, and it still reports every account it targets. Unknown IDs match nothing rather than erroring.

### Changed
- A reel's `--post-settings` is now optional: when omitted, the API fills the duration and audio from the settings the attached design was generated with, falling back to 30 seconds with no audio.

## [1.2.0] - 2026-07-16

Adds opt-in AI image generation (the Embed API's `generateImages` feature) and fixes the API base URL to the hosted endpoint.

### Added
- **AI image generation** (opt-in) on all generate/import commands and both one-shot commands: `--generate-images`, `--image-context <text>` (**required** when generating images), `--image-placement auto|background|in-line`, `--image-strategy strategic|all`. Best-effort — `--wait` results surface the `GENERATE_IMAGES` job step as `imageGeneration` (a COMPLETED post can still have a skipped/failed image step, e.g. free plan / over AI-image quota). AI images bill against the org's separate AI-image quota, not the post's slide credits.
- `import-and-schedule` — one-shot import + schedule, the counterpart to `generate-and-schedule`. Takes `--slides` (carousel array) / `--slide` (single image) / `--slides-file`, plus `--post-type CAROUSEL|IMAGE`, the schedule options, and the AI-image flags. `--file` is the schedule body (as in `generate-and-schedule`). On scheduling failure it returns the `designId` so you can retry without re-importing.

### Removed
- The `--base-url` global flag and `POSTNITRO_API_BASE_URL` environment variable. The API base URL is now a fixed constant (`https://embed-api.postnitro.ai`) — PostNitro is hosted, not self-hosted, so the endpoint is always the same.

## [1.1.0] - 2026-07-13

Tracks the Embed API changes (IMAGE posts, `DESIGN` response type, `editorUrl`, infographic layout on images).

### Added
- `image generate | import | status | output | import-template` — single-image posts, mirroring the `carousel` commands. `image import` takes a **single slide object** (via `--slide`/`--file`), not an array, and supports the infographic layout (`layoutType`/`layoutConfig`).
- `DESIGN` as a `--response-type` value — creates the editable design without rendering a PDF/PNG (returns `designId` + `editorUrl` only). Accepted anywhere `--response-type` is (generate/import, `image`, `generate-and-schedule`, `defaults set`).
- `editorUrl` (deep link to open the design in the editor) surfaced in all generate/import/output results.
- `--post-type CAROUSEL|IMAGE` on `generate-and-schedule`.

### Changed
- `--response-type` values are now validated/normalized (case-insensitive) to `PDF`/`PNG`/`DESIGN`; invalid values fail fast with a clear error.
- The CLI still defaults `--response-type` to `PDF` and always sends it explicitly, so it is unaffected by the API's new `DESIGN` default for omitted values.
- `carousel output` now reports `aspectRatio`/`editorUrl` and omits `data`/`mimeType`/`outputType` for `DESIGN` responses.

## [1.0.1] - 2026-07-06

Aligns the npm version with the ClawHub skill (1.0.0) as a patch. No CLI code changes — `dist/` is unchanged from 0.1.0; this release is docs, skill packaging, and metadata.

### Added
- Deep-dive docs: `QUICK_START`, `HOW_TO_RUN`, `PLATFORM_SETTINGS`, `PROJECT_STRUCTURE`, `FEATURES`, `PUBLISHING`.
- Self-contained skill folder `skills/postnitro/` with `examples/` and `references/cli-reference.md`.

### Changed
- Repackaged as a Claude Code skill/plugin; rewrote skill + README messaging to be outcome-led and consistent across all surfaces.
- Renamed the repository to `postnitro-agent`; updated `repository`/`homepage` metadata.
- Corrected pricing docs: the Embed API requires a paid subscription (no free tier).

### Security
- Added credential-storage, destructive-command (`social disconnect` / `schedule delete`), and scope ("when not to use") warnings per the ClawHub security audit; documented that the skill runs no background processes or persistence.

## [0.1.0] - 2026-07-03

### Added
- Initial release of the PostNitro CLI (`@postnitro/cli`).
- `auth set-key | status | clear` — API key management (`~/.postnitro-cli/config.json`).
- `defaults get | set` — save default template/brand/preset/response-type.
- `template list`, `brand list | get | create | update`, `preset list` — resource discovery and brand kits.
- `carousel import-template | generate | import | status | output` — AI generation (topic/article/X), custom-slide import, async status polling, and output retrieval.
- `social list | get | disconnect` — connected social-account management.
- `schedule list | create | get | update | delete` — scheduled posts and drafts for LinkedIn, Instagram, TikTok, and Threads.
- `generate-and-schedule` — one-shot generate-then-schedule.
- `--wait` on generate/import to poll to completion and return the final output (including `designId`) in one call.
- Inline JSON options that override `--file`: `--slides` (import), `--data` (brand), and `--post-content` / `--selected-accounts` / `--*-post-settings` / `--post-settings` (schedule + generate-and-schedule).
- JSON output on stdout (exit 0) and JSON errors on stderr (exit 1) for safe agent/script parsing.
- Claude Code skill + plugin: root `SKILL.md`, `skills/postnitro/SKILL.md`, and `.claude-plugin/` manifests.
- Example slide files under `examples/` and a runnable `examples/basic-usage.sh`.
