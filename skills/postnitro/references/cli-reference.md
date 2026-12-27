# PostNitro CLI — Command Reference

Complete reference for `@postnitro/cli`. Every command prints JSON on stdout (exit 0) or a
`{ "success": false, "error": { "message": ... } }` object on stderr (exit 1).

## Global options

Available on every command:

| Flag | Purpose |
|------|---------|
| `--api-key <key>` | API key (overrides env/saved config) |
| `-V, --version` | Print version |
| `-h, --help` | Help for any command/subcommand |

## auth

```
postnitro auth set-key <key>   # save to ~/.postnitro-cli/config.json
postnitro auth status          # { configured, source, apiKey (masked) }
postnitro auth clear           # remove saved key
```

> **Security:** `auth set-key` stores the API key in **plaintext** at `~/.postnitro-cli/config.json`. Restrict its file permissions (`chmod 600`), avoid shared or untrusted machines, and run `auth clear` to remove it. In CI, prefer `--api-key` or the `POSTNITRO_API_KEY` env var over the saved file.

## defaults

```
postnitro defaults get
postnitro defaults set [--template-id <id>] [--brand-id <id>] [--preset-id <id>] [--response-type PDF|PNG|DESIGN]
```
Requires at least one field. Resolution order per field: explicit flag → saved default → auto-select (when exactly one candidate exists).

## template / brand / preset (discovery)

```
postnitro template list [--page <n>] [--limit <n>]
postnitro preset list   [--page <n>] [--limit <n>]
postnitro brand list    [--page <n>] [--limit <n>]
postnitro brand get <id>
postnitro brand create  (--name --handle --image [--company-detail] [--no-show-name|--no-show-handle|--no-show-image]) | --data <json> | --file <json>
postnitro brand update <id> ...same as create...
```
`--data` (inline JSON object) overrides `--file`, which overrides the individual flags.

On a v3 key, `template list` gives each template's `version`: v3 ones first, then the classic editor's (`2`, `deprecated`), which still work, in their look. `brand create | update` also take `--theme <json|@file>` (`null` clears it).

## template and media (v3 keys only)

```
postnitro template create --name <name> (--base-template-id <id> | --post-type CAROUSEL|IMAGE|VIDEO) [--theme <json|@file>]
postnitro template get <id>
postnitro template update <id> [--name <name>] [--theme <json|@file|null>]
postnitro template duplicate <id> [--name <name>]
postnitro template delete <id> --yes                               # designs made from it are kept
postnitro media upload <file>                                      # .png .jpg .gif .webp .avif, 10 MB at most
postnitro media list [--type image|vector|audio|video] [--page <n>] [--limit <n>]   # with the storage used
postnitro media delete <id> --yes [--force]
```
`--theme`: `{"colors":{"primary":"#076C5C"},"fonts":{"heading":"Poppins"}}`. `media delete` is refused while a scheduled post uses the file, or a post, template or brand shows it (`--force` deletes it from those).

## carousel

```
postnitro carousel import-template                 # prints the slide schema + rules
postnitro carousel generate --context <text> [--type text|article|x] [--instructions <text>]
                            [--template-id] [--brand-id] [--preset-id] [--response-type PDF|PNG|DESIGN]
                            [--requestor-id <id>] [--wait]
postnitro carousel import (--slides <json> | --file <path>)
                          [--template-id] [--brand-id] [--response-type] [--requestor-id] [--wait]
postnitro carousel status <embedPostId>            # progress + step logs
postnitro carousel output <embedPostId>            # file URL(s) + designId + editorUrl
```
- `--type`: `text` (topic/text), `article` (article URL), `x` (X post URL).
- `--response-type`: `PDF` (default) | `PNG` | `DESIGN`. `DESIGN` skips rendering — no file is produced, output has `designId` + `editorUrl` only.
- `--wait`: poll to completion; returns final output incl. `designId` and `editorUrl`.
- `--slides` (inline JSON) overrides `--file`; accepts a bare array or `{ "slides": [...] }`.
- AI images: add `--generate-images` (+ optional `--image-placement`/`--image-strategy`/`--image-context`) — see [AI image generation](#ai-image-generation-generateimages).

## image

Single-image posts. Mirrors `carousel`, but produces one image and `import` takes a **single slide object** (not an array).

```
postnitro image import-template                    # prints the image-slide schema + rules
postnitro image generate --context <text> [--type text|article|x] [--instructions <text>]
                         [--template-id] [--brand-id] [--preset-id] [--response-type PDF|PNG|DESIGN]
                         [--requestor-id <id>] [--wait]
postnitro image import (--slide <json> | --file <path>)
                       [--template-id] [--brand-id] [--response-type] [--requestor-id] [--wait]
postnitro image status <embedPostId>               # progress + step logs
postnitro image output <embedPostId>               # file URL(s) + designId + editorUrl
```
- `--slide` (inline JSON) overrides `--file`; a **single object** (arrays are rejected — those are CAROUSEL-only). Accepts a bare object or `{ "slides": { ... } }`.
- Allowed slide fields: `heading` (required), `sub_heading`, `description`, `cta_button`, `image`, `background_image`, plus `layoutType`/`layoutConfig` for the infographic layout. Any other field is rejected.
- Infographic layout works on IMAGE too — set `layoutType: "infographic"` + `layoutConfig` (same schema as carousel; see below). Every column and content item needs a caller-provided `id`.
- AI images: `--generate-images` (+ optional flags) works here too — see [AI image generation](#ai-image-generation-generateimages).

## video

Video posts. Slides are **scenes**, so `import` takes the same slide **array** as `carousel`. A video is animated without being asked; the optional extras are its motion style, a saved sequence and an audio track.

```
postnitro video import-template                    # prints the slide rules + motion settings
postnitro video generate --context <text> [--type text|article|x] [--instructions <text>]
                         [--template-id] [--brand-id] [--preset-id] [--response-type MP4|DESIGN]
                         [--motion-style <name|id>] [--sequence <id>] [--background-music-id <id>] [--background-music-volume <0-100>] [--voiceover] [--voice <name>] [--voice-tone <tone>] [--no-captions]
                         [--requestor-id <id>] [--wait]
postnitro video import (--slides <json> | --file <path>)
                       [--template-id] [--brand-id] [--response-type MP4|DESIGN]
                       [--motion-style <name|id>] [--sequence <id>] [--background-music-id <id>] [--background-music-volume <0-100>] [--voiceover] [--voice <name>] [--voice-tone <tone>] [--no-captions] [--requestor-id] [--wait]
postnitro video status <embedPostId>               # progress + step logs
postnitro video output <embedPostId>               # MP4 URL + designId + editorUrl + duration
```
- **Response types:** only `MP4` (renders the video) and `DESIGN` (no render — finish it in the video maker). `PDF`/`PNG` are rejected for a video, and `MP4` is rejected for every other post type. Video commands default to `DESIGN`; a saved `PDF`/`PNG` default is treated as `DESIGN` with a note in `warnings`.
- `--motion-style <name|id>`: how every scene moves — a built-in style's name (`clean`, `bold`, …; `none` keeps it still) or a saved style's id, from `postnitro motion styles`. Without it, the template's own motion, else `clean`.
- `--sequence <id>`: a saved sequence's id, from `postnitro motion sequences` — its animations on every scene, over the style.
- **No length to set:** a video runs as long as its motion takes; `output` and `--wait` give it as `duration` (seconds). Up to the plan's limit (2:00 on Starter, 3:00 on Creator, 5:00 on Creator+, 7:00 on Team, 10:00 on Team+, Agency and Enterprise) it renders as `MP4`. A longer one fails as `MP4`, but its design is kept: the error carries `designId`, `editorUrl` and `duration`, to shorten it in the editor. `--video-duration` from older versions is accepted and ignored.
- `--background-music-id <id>` — the music: an audio **ID** from `postnitro audio list`, never a URL. Omit for no music. `--audio-id`, its older name, still works.
- `--background-music-volume <0-100>` — the music's volume (default 100). It's lowered to 30% while the voiceover speaks.
- `--voiceover` — an **AI voiceover**: the AI writes a spoken line for every scene and records it, with its words as captions. `--voice <name>` (`alloy`, `ash`, `ballad`, `coral` (default), `echo`, `fable`, `nova`, `onyx`, `sage`, `shimmer`, `verse`) and `--voice-tone <tone>` (`upbeat` (default), `calm`, `professional`, `storyteller`, or your own words, up to 80 characters) imply it; `--no-captions` hides the captions. No script is taken. Each scene lasts as long as its line. It costs the plan's **AI tokens** (the script's, and 5,000 a minute of audio), not API credits, and is best-effort: with the tokens used up the video is made without it, and the status's `VOICEOVER` step says why. On `post edit`, a narrated video is narrated again in its voice and tone; `--no-voiceover` takes it off.
- Slides follow the carousel rules exactly (1 `starting_slide` first, ≥1 `body_slide`, 1 `ending_slide` last); infographic layouts work on scenes too.
- Rendering a video is slower than a carousel — typically 15-45s for `--wait` with `MP4`, and longer for designs with GIFs.
- The length and audio carry over automatically when the video is scheduled as a reel, so `--post-settings` is usually unnecessary.
- AI images: `--generate-images` (+ optional flags) works here too — see [AI image generation](#ai-image-generation-generateimages).

## motion

The motion styles and sequences that `--motion-style` and `--sequence` take. They're saved in the PostNitro app's video editor (Your styles, Your sequences) or through the API; the CLI lists them.

```
postnitro motion styles      # { count, styles: [{ id, name, builtIn, summary, createdAt?, updatedAt? }] }
postnitro motion sequences   # { count, sequences: [...] }, same fields
```
- A built-in style's `id` is its name (`clean`, `bold`, …); a saved one's is a generated id. Either goes in `--motion-style`.
- An empty `sequences` list comes with a `note`: make the video without `--sequence`.

## post

Read and edit a post made through the API (generate or import), by its **`embedPostId`** — the one generate, import or an edit returned, since they all name the same design. Never a `designId`.

```
postnitro post get <embedPostId>                    # { embedPostId, designId, templateId?, postType, name, size, brand, slides, videoSettings?, editorUrl }
postnitro post edit <embedPostId> (--file <path> | --slides <json>)
                      [--template-id <id>] [--brand-id <id>]
                      [--response-type DESIGN|PDF|PNG|MP4] [--requestor-id <id>]
                      [--motion-style <name|id>] [--sequence <id>] [--background-music-id <id>] [--background-music-volume <0-100>] [--voiceover] [--voice <name>] [--voice-tone <tone>] [--no-captions]   # a video only
                      [--generate-images --image-context <text> ...] [--wait]
postnitro post status <embedPostId>              # the edit's progress
postnitro post output <embedPostId>              # the edit's output
```
- `get` returns the slides in **import's shape**: an array of typed slides for a carousel or video, one object (no `type`) for an image. Free.
- `edit` **replaces every slide**, in place: the design keeps its `designId` and name, and its template's look and size and its brand unless `--template-id` or `--brand-id` gives new ones; a video keeps its style and audio unless the flags change them. Anything scheduled with it shows the edit.
- `--file` takes the slides (array or object, bare or under `slides`), so `get`'s output, changed, goes straight back; only its `slides` are read. `--slides` takes the same inline.
- `--response-type` defaults to `DESIGN`; saved defaults don't apply, the template and brand included. The API checks it against the design's type (`MP4`/`DESIGN` for a video).
- Free on a v3 key; costs **1 credit per slide** sent on a v2 key. A post still being made has no design yet: it's refused (`422`) until it completes. A slide whose title is off comes back without a `heading`, which import requires: add one.

## audio

Audio tracks used by video posts (`--background-music-id`) and scheduled reels (`postSettings.backgroundMusicId`). **Upload happens in the PostNitro app** — the CLI lists and deletes only.

```
postnitro audio list [--page <n>] [--limit <n>]   # { count, audios: [{ id, name, url, duration, artistName, source, createdAt }] }
postnitro audio delete <id> --yes                 # destructive
```
- `id` is the value to pass as `--background-music-id` / `postSettings.backgroundMusicId`. `url` is for previewing; the API always wants the ID.
- `duration` is the **track's** length in seconds — a longer track is simply cut off at the video's length.
- An empty list means the workspace has no audio yet; the result includes a `note` saying so. Create the video without `--background-music-id`, or upload a track in the app first.
- **Destructive:** `audio delete` permanently removes the record and the stored file. It is refused (400) while a scheduled post still references the track — remove it from those posts first. Videos already rendered to MP4 keep their audio, since the track is baked into the file. Requires `--yes`.

## AI image generation (`generateImages`)

Opt-in AI image generation, available on **every** generate/import command (carousel, image, and video) and on `generate-and-schedule`. Images are generated and baked into the design before rendering, so they appear in the rendered file and in the editor.

| Flag | Values | Default | Notes |
|------|--------|---------|-------|
| `--generate-images` | (boolean) | off | Opt in. Also implied by any flag below. |
| `--image-context <text>` | string | — | **Required** when generating images: a short visual brief for the image prompts. |
| `--image-placement <mode>` | `auto` \| `background` \| `in-line` | `auto` | `auto` = AI decides per slide. |
| `--image-strategy <mode>` | `strategic` \| `all` | `strategic` | `strategic` ≈ 50% of slides; `all` = every eligible slide. |

- `--image-context` is required whenever image generation is enabled — the CLI fails fast if it's missing.
- The two enums are validated client-side (fails fast on a bad value).
- **Best-effort:** the post still completes if image generation fails or isn't permitted. With `--wait`, the result includes `imageGeneration` (the `GENERATE_IMAGES` job step); a `FAILED` status there (e.g. free plan, or over the org's AI-image quota) means the post completed without images. Without `--wait`, the step appears in `status` logs.
- **Credits:** AI images consume the organization's **separate AI-image quota** — what the post itself costs is unchanged. Free plans cannot generate AI images.
- Adds latency (real images are rendered); keep polling `status` until `COMPLETED`.

## social

```
postnitro social list                 # { count, accounts: [{ id, platform, handle, name, accountType, status }] }
postnitro social get <id>
postnitro social disconnect <id> --yes # destructive
```

> **Destructive:** `social disconnect` removes the linked social account from your workspace. Scheduled posts targeting it will fail to publish, and restoring access requires reconnecting and re-authenticating. Requires `--yes`.

## schedule

```
postnitro schedule list --from <date> --to <date> [--accounts <id,id>] [--with-analytics]
postnitro schedule create --status DRAFT|SCHEDULED --scheduled-at <iso>
                          [--design-id <id> | --v3-design-id <id>] [--file <json>]
                          [--post-content <json>] [--selected-accounts <json>]
                          [--instagram-post-settings <json>] [--tiktok-post-settings <json>]
                          [--linkedin-post-settings <json>] [--threads-post-settings <json>]
                          [--facebook-post-settings <json>] [--pinterest-post-settings <json>]
                          [--post-settings <json>]
postnitro schedule get <id> [--with-analytics]
postnitro schedule update <id> ...same flags as create...   # REPLACES state
postnitro schedule delete <id> --yes
```
- **`schedule delete` is destructive:** it permanently cancels and removes the scheduled post — this cannot be undone. Requires `--yes`.
- Requires either `--design-id` (or, for a v3 design, `--v3-design-id`) or non-empty `--post-content`. On a v3 key, `--design-id` is taken as a v3 design's too.
- `--scheduled-at` must be a **future** ISO-8601 datetime (trailing `Z`).
- Inline JSON flags override the same field in `--file`.
- `--accounts <id,id>` (list only) filters by social account — comma-separated IDs from `postnitro social list`. It filters **posts**, not the accounts within them: a post targeting two platforms is returned when you filter by either, and it still reports every account it targets. Unknown IDs match nothing rather than erroring.
- `--with-analytics` (list and get) adds `analytics` to each account: `trackingStatus` and `latest`, the post's lifetime totals from the newest daily snapshot (`date`, `collectedAt`, `metrics`: impressions, reach, views, likes, reactions, comments, shares, saves, clicks, outboundClicks, engagements; LinkedIn also sends, profileViews, followersGained, premiumCtaClicks; Pinterest also profileViews, followersGained, videoStarts, tenSecondViews, completedViews). Latest numbers only, not a trend. A `null` metric means the platform doesn't report it, not zero; `analytics` is `null` for an account with nothing collected yet.
- `--post-settings` carries a reel's audio (`{"backgroundMusicId":"..."}`) and is **optional**: when omitted, the reel takes the audio the attached design was made with, if any. `audioId` must be an audio ID in your workspace. A reel runs as long as its design, so there's no length to set; a `videoDuration` sent is ignored.

## generate-and-schedule

```
postnitro generate-and-schedule --context <text> --status DRAFT|SCHEDULED --scheduled-at <iso>
                                [--post-type CAROUSEL|IMAGE|VIDEO] [--motion-style <name|id>] [--sequence <id>] [--background-music-id <id>] [--background-music-volume <0-100>] [--voiceover] [--voice <name>] [--voice-tone <tone>] [--no-captions]
                                [ ...all generate flags... ]
                                [--generate-images --image-context <text> ...]   # optional AI images
                                [--design-id] [--file <json>]
                                [--post-content] [--selected-accounts] [--*-post-settings] [--post-settings]
```
Generates → waits → schedules in one call. `--post-type` defaults to `CAROUSEL` (use `IMAGE` for a single-image post, or `VIDEO` for a video — `VIDEO` also takes `--motion-style`/`--sequence`/`--background-music-id`/`--voiceover`, and only `MP4`/`DESIGN` response types). Also accepts the [AI image generation](#ai-image-generation-generateimages) flags. On scheduling failure the error includes the `designId` so you can retry `schedule create` without regenerating.

## import-and-schedule

```
postnitro import-and-schedule --status DRAFT|SCHEDULED --scheduled-at <iso>
                              [--post-type CAROUSEL|IMAGE|VIDEO] [--motion-style <name|id>] [--sequence <id>] [--background-music-id <id>] [--background-music-volume <0-100>] [--voiceover] [--voice <name>] [--voice-tone <tone>] [--no-captions]
                              (--slides <json> | --slide <json> | --slides-file <path>)
                              [--template-id] [--brand-id] [--response-type] [--requestor-id]
                              [--generate-images --image-context <text> ...]   # optional AI images
                              [--design-id] [--file <json>]
                              [--post-content] [--selected-accounts] [--*-post-settings] [--post-settings]
```
Imports your own content → waits → schedules in one call (the import-side counterpart of `generate-and-schedule`). `--post-type` defaults to `CAROUSEL` — pass `--slides` (array) for CAROUSEL or VIDEO, or `--slide` (single object) for IMAGE; `--slides-file` reads either from a file. A VIDEO also takes `--motion-style`/`--sequence`/`--background-music-id`/`--voiceover`.

> **Flag note:** here `--file` is the **schedule body** (postContent/accounts/settings), matching `generate-and-schedule` — so slide content comes from `--slides` / `--slide` / `--slides-file`, not `--file`.

Also accepts the [AI image generation](#ai-image-generation-generateimages) flags. On scheduling failure the error includes the `designId` so you can retry `schedule create` without re-importing.

## v3 (v3 keys only)

```
postnitro v3 create [--post-type carousel|image|video] [--template-id <id>] [--brand-id <id> | --no-brand]
                    [--name <name>] [--size <WxH> | --aspect-ratio <ratio>] [--theme <json|@file>]
                    [--slides <json|@file>] [--requestor-id <id>]                      # free
postnitro v3 generate --context <text> [--type text|article|x] [--instructions <text>] [--preset-id <id>]
                      [--slide-count <1-50>] [ ...create's flags but --slides... ]     # the plan's AI tokens
                                              # create and generate need --post-type or --template-id
postnitro v3 generate-and-schedule ...generate's flags... --status DRAFT|SCHEDULED --scheduled-at <iso>
                      [--file <json>] [--post-content] [--selected-accounts] [--*-post-settings] [--post-settings]
postnitro v3 get <id> [--view html|json|all] [--slides <1,2|s_3>] [--out <dir>]        # free
postnitro v3 write <id> [--slide <n|id> --html <file>]... [--add <file>]... [--from <dir>] [--revision <n>]
postnitro v3 run <id> --commands <json|@file> [--revision <n>]                         # free
postnitro v3 export <id> --format pdf|png|mp4 [--fps 30|60] [--download <path>] [--no-wait] [--timeout <s>]
postnitro v3 export-status <id> <embedPostId> [--download <path>]
postnitro v3 list [--source api|editor|ai] [--page] [--limit]
postnitro v3 templates [--post-type] [--page] [--limit]
postnitro v3 layouts [--template-id <id> | --post-type <type>]      # alias: presets
postnitro v3 commands
```
- `--slides`: a list (or `{"slides": [...]}`), each an import slide (`heading`, `sub_heading`, `description`, `cta_button`, `image`, `background_image`, `background_color`, `text_color`, `items`), a role map (`{"preset", "roles"}` from `v3 layouts`) or `{"html"}`. Left out: the template's slides.
- `get --out dir` writes `slide-N.html` for each slide and `design.json` (the design, its revision and each file's slide). `write --from dir` sends only the files changed since, and adds new `slide-*.html` files at the end; it reads the folder again afterwards. Deleting a file leaves its slide: use `v3 run` with `delete_slides`.
- `--revision`: refused with a 409 (`code: conflict`) when the design was saved since that revision (in the editor too). Read it again.
- `export --format mp4` waits for the render, its progress on stderr; `--no-wait` answers with the `embedPostId` for `export-status`. An export counts as a download on the plan.
- `generate-and-schedule` reads the schedule's inputs first, so a mistake there costs nothing; if scheduling fails after the post is made, the error names the design to retry with `schedule create --v3-design-id`.

---

## Captions — `postContent`

JSON object keyed by platform. At least one non-empty caption unless `--design-id` is set. Hashtags auto-extracted.
Keys: `common`, `linkedin`, `instagram`, `tiktok`, `facebook`, `threads`, `pinterest` (Pin description; first 800 chars published).

## Platform settings

| Flag | Shape |
|------|-------|
| `--linkedin-post-settings` | `{"postType":"carousel\|document\|image\|reel","postTitle":"..."}` — `document` needs 5–90 char `postTitle` |
| `--instagram-post-settings` | `{"postType":"carousel\|image\|reel","postAsStory":false}` |
| `--tiktok-post-settings` | `{"postType":"carousel\|reel","privacyLevel":"PUBLIC_TO_EVERYONE\|MUTUAL_FOLLOW_FRIENDS\|SELF_ONLY","canComment":true,"canDuet":true,"canStitch":true,"autoAddMusic":false,"postTitle":null,"isBrandedContent":false,"isYourBrand":false,"isThirdPartyBrand":false,"isAIGeneratedContent":true}` |
| `--threads-post-settings` | `{"postType":"carousel\|image\|reel"}` |
| `--facebook-post-settings` | `{"postType":"carousel\|link_carousel\|image\|reel"}`; `link_carousel` also takes `linkUrl` (required when scheduled), `callToAction`, `showEndCard`, `useSlideTitles`, `useSlideDescriptions`. Accounts are Pages; design required when scheduled |
| `--pinterest-post-settings` | `{"postType":"carousel\|image\|reel","title":"...","link":"https://..."}` — `carousel` = carousel Pin (2–5 slides), `image` = image Pin, `reel` = video Pin; `title` optional (≤100 chars), `link` optional http(s) URL. Accounts are boards (one account per board, no board field); required when a board is selected and a design is set; design required when scheduled; any size except ultra-wide (>21:9), 2:3 recommended |
| `--post-settings` (reel) | `{"backgroundMusicId":"..."}` — optional; the reel runs as long as its design |

## Slide schema (import)

For **carousel** import: exactly one `starting_slide` (first), ≥1 `body_slide`, exactly one `ending_slide` (last). For **image** import it's a single object with no `type` field (see the `image` section above).

| Field | Notes |
|-------|-------|
| `type` | `starting_slide` \| `body_slide` \| `ending_slide` (required) |
| `heading` | required on every slide |
| `sub_heading` | optional |
| `description` | optional body text |
| `image` | optional image URL (public); ignored if `layoutType: "infographic"` |
| `background_image` | optional background URL |
| `cta_button` | optional CTA text |
| `layoutType` | `default` \| `infographic` |
| `layoutConfig` | required when `layoutType: "infographic"` |

Infographic `layoutConfig` (works on both carousel and image slides):
```json
{
  "hasHeader": true,
  "columnCount": 1,
  "displayCounterAs": "counter",  // "counter" (default) | "none"
  "columnDisplay": "grid",        // "grid" (comparative, default) or "cycle" (sequential; data in FIRST column only)
  "columnData": [
    {
      "id": "col-1",
      "header": "Column",
      "content": [
        {
          "id": "item-1",
          "icon": null,
          "title": "Item",
          "description": "<p dir=\"ltr\">HTML string</p>",
          "titleEnabled": true,
          "descriptionEnabled": true
        }
      ]
    }
  ]
}
```
Max 3 columns. Setting `layoutType: "infographic"` replaces the slide's `image`. **Every column and content item needs a caller-provided `id`** — the API does not auto-generate them. `description` is an HTML string. Omitted `layoutConfig` fields use the defaults above; if `layoutType` is `infographic` but `layoutConfig` is missing, the slide falls back to the default layout.

## Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `POSTNITRO_API_KEY` | – | API key |
| `POSTNITRO_CONFIG_DIR` | `~/.postnitro-cli` | Config/defaults location |
| `POSTNITRO_API_URL` | `https://embed-api.postnitro.ai` | The Embed API to call, e.g. a staging one |
