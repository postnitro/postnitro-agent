---
name: postnitro
description: Create on-brand social media carousels, single-image posts, and short videos, and schedule them to LinkedIn, Instagram, TikTok, Threads, Facebook Pages, and Pinterest from a single command. Turn a topic, article, or X thread into a finished multi-slide post, image, or video (with an optional audio track) — or import your own content — then publish or draft it automatically. Fully scriptable (JSON in, JSON out), so an AI agent can run the entire create-to-schedule workflow. Use this skill whenever the user wants to create a carousel, image post, video, reel, slide post, or multi-slide content, repurpose an article, blog post, or X thread into slides or a video, automate and schedule social media posts, or check how posts published through PostNitro are performing on LinkedIn and Pinterest. Use it to create and schedule content through PostNitro, not as a general social-media strategy advisor. Requires a PostNitro API key.
homepage: https://postnitro.ai
metadata: {"openclaw":{"emoji":"🎠","primaryEnv":"POSTNITRO_API_KEY","requires":{"bins":[],"env":["POSTNITRO_API_KEY"]}}}
---

# PostNitro — Create & Schedule Social Posts

PostNitro creates on-brand social media posts — multi-slide carousels, single images, and short videos — and schedules them across LinkedIn, Instagram, TikTok, Threads, Facebook Pages, and Pinterest boards. This skill drives it from the command line, so an agent can take a topic, article, or your own content and produce a finished, scheduled post in one workflow. Every command is JSON in / JSON out — safe to script and chain.

## Setup

1. Install the CLI:
   ```bash
   npm install -g @postnitro/cli
   ```
2. Sign up at https://postnitro.ai and subscribe to a plan — the Embed API requires a **paid subscription** (no free tier). Then generate an API key at account settings → **Embed** → Generate API Key.
3. Authenticate (in order of precedence: `--api-key` flag → env var → saved config):
   ```bash
   postnitro auth set-key pn-xxxx        # persists to ~/.postnitro-cli/config.json
   export POSTNITRO_API_KEY="pn-xxxx"    # or use an env var
   ```
4. Save defaults so you don't repeat template/brand/preset IDs on every call (the CLI's alternative to per-call flags — no env vars needed):
   ```bash
   postnitro defaults set --template-id <id> --brand-id <id> --preset-id <id> --response-type PDF
   ```

| Env var | Required | Purpose |
|---------|----------|---------|
| `POSTNITRO_API_KEY` | Yes* | API key (*unless passed via `--api-key` or saved with `auth set-key`) |

> **Key rule:** `carousel generate`/`import` return an **`embedPostId`** (the async job). To *schedule* the result you need its **`designId`** (from the `--wait` output or `carousel output`). Never pass an `embedPostId` to `schedule`.

> **Security:** `auth set-key` stores your API key in plaintext at `~/.postnitro-cli/config.json`. Restrict its file permissions and avoid shared or untrusted machines; run `auth clear` to remove it. This skill runs **no background processes, cron jobs, or startup scripts** — the only local state is the API key and saved defaults, both disclosed above.

> **When NOT to use:** as a general social-media strategy advisor when no content is being produced. *(PostNitro composes with other tools — e.g., create a carousel here, then schedule it elsewhere — so pairing it with another scheduler is fine.)*

## v3 keys

A key made for PostNitro's v3 editor makes v3 designs through the same commands; the CLI learns which from the API,
and PostNitro's Embed settings show each key's version. On a v3 key, `--template-id`, `--brand-id` and `--preset-id` are optional; `--theme`
(JSON or `@file.json`: `{"colors":{"primary":"#076C5C"},"fonts":{"heading":"Poppins"}}`) sets colours and fonts
on generate, import, edit and brands; `--aspect-ratio` (`4:5`, `9:16`, ...) a generate's or import's size over the
template's; `--slide-count` sets how many slides generate makes. `template create |
get | update | duplicate | delete` give each client its own look; `media upload <file>` keeps a picture with no
public link and prints its url for a slide's `image`; `media list` shows the library and the plan's storage used,
and `media delete <id> --yes` frees some (ask the user first). `--generate-images` makes AI
pictures on a v3 key too, 10 a post at most, in empty photo spots first. Video settings are made in the app.

`postnitro v3` works on a v3 design as HTML: `v3 create` (slides as import slides, role maps or `{html}`) or
`v3 generate`; `v3 get ID --out dir` writes each slide's HTML, `v3 write ID --from dir` writes back the slides
changed; `v3 run ID --commands …` runs the editor's commands (`v3 commands` lists them);
`v3 export ID --format pdf|png|mp4 --download path`; `v3 generate-and-schedule`, or `schedule create
--v3-design-id`. Only `v3 generate` costs: the plan's AI tokens. A 409 means the design was saved since it was
read: read it again.

A v2 key's line on stderr says v2's API is deprecated (it stops on 1 March 2027): tell the user once, and suggest a
new key from PostNitro's Embed settings, on a plan with v3 keys (see Pricing).

## Core Workflow

Every create command is asynchronous — `--wait` handles the polling and returns the finished output (including `designId` and `editorUrl`) in one call.

### 1. Create a post

Two independent choices decide which command you run:

- **Post type** — a multi-slide `carousel`, a single `image`, or a `video`.
- **Content source** — let AI write it (`generate`) or supply your own (`import`).

That's six commands:

| | `generate` (AI writes it) | `import` (you supply content) |
|---|---|---|
| **`carousel`** (multi-slide) | `postnitro carousel generate` | `postnitro carousel import` |
| **`image`** (single) | `postnitro image generate` | `postnitro image import` |
| **`video`** (slides become scenes) | `postnitro video generate` | `postnitro video import` |

All six take `--template-id`/`--brand-id` (from flags or saved defaults) plus the modifiers in step 2, and every result includes the **`designId`** (needed to schedule) and an **`editorUrl`**.

#### AI-generated (`generate`)

```bash
postnitro carousel generate \
  --context "5 tips for growing your LinkedIn audience in 2026" \
  --type text \
  --instructions "Professional tone, actionable advice" \
  --wait

# Single image instead — same flags, just the image subcommand
postnitro image generate --context "Announce our new scheduling feature" --wait

# Video — same flags; it comes animated, so ask for the MP4 when you want the file
postnitro video generate --context "3 habits that make remote teams faster" \
  --response-type MP4 --wait
```

**`--type` values:**
- `text` — `--context` is the topic/text to turn into a post
- `article` — `--context` is an article URL to extract and convert
- `x` — `--context` is an X (Twitter) post/thread URL

`generate` also needs an AI preset (`--preset-id`, or a saved default).

#### Import your own content (`import`)

```bash
# Carousel — slides is an ARRAY of typed slides (inline --slides overrides --file)
postnitro carousel import --slides '{"slides":[
  {"type":"starting_slide","heading":"Your Title","description":"Intro text"},
  {"type":"body_slide","heading":"Key Point","description":"Details here"},
  {"type":"ending_slide","heading":"Take Action!","cta_button":"Learn More"}
]}' --wait
postnitro carousel import --file ./slides.json --wait

# Single image — slide is a SINGLE OBJECT (not an array), via --slide
postnitro image import --slide '{"heading":"Welcome!","sub_heading":"Subtitle","cta_button":"Learn more"}' --wait

# Video — same slide ARRAY as a carousel; each slide is a scene
postnitro video import --file ./scenes.json --response-type MP4 --wait
```

- **Carousel** (`--slides`, array): exactly 1 `starting_slide` (first), ≥1 `body_slide`, exactly 1 `ending_slide` (last); `heading` required on every slide. Run `postnitro carousel import-template` for the schema. Ready-to-use: [examples/import-default.json](examples/import-default.json), [examples/import-infographics.json](examples/import-infographics.json).
- **Image** (`--slide`, one object): fields `heading` (required), `sub_heading`, `description`, `cta_button`, `image`, `background_image`, and on a v3 key `background_color` and `text_color` (carousel slides take them too) (plus infographic — see step 2). Sending an array here is rejected. Run `postnitro image import-template` for the schema.
- **Video** (`--slides`, array): the carousel rules exactly — each slide becomes a scene, in order. Run `postnitro video import-template` for the schema and the motion settings.

### 2. Options for any create command

These layer onto any of the four commands above (and onto `generate-and-schedule`).

#### Output format — `--response-type PDF | PNG | DESIGN | MP4`

Default `PDF` (single file URL). `PNG` returns one URL per slide. `DESIGN` **skips rendering** — no file is produced; you get just the `designId` + `editorUrl`, the fastest option when you only need to schedule or edit.

`MP4` (single video URL) belongs to `video` only, and a video accepts **nothing but** `MP4` or `DESIGN` — never `PDF`/`PNG`. Video commands default to `DESIGN`, so pass `--response-type MP4` when you want the file. `MP4` also can't be stored via `defaults set`, since it would break carousel and image calls.

#### Video motion & audio — `video` only

```bash
postnitro motion styles                    # built-in styles by name, saved ones by id
postnitro motion sequences                 # saved sequences, by id
postnitro audio list                       # find an audio track's ID
postnitro video generate --context "..." --response-type MP4 --motion-style bold --background-music-id <audioId> --voiceover --wait
```

- **Every video is animated** without being asked: by its template's own motion, else the `clean` style. All three flags are optional.
- `--motion-style <name-or-id>` — how every scene moves: a built-in style's name (`clean`, `bold`, …; `none` keeps it still) or a saved style's id.
- `--sequence <id>` — a saved sequence's id: its animations on every scene, over the style.
- `--background-music-id <id>` — the music: an audio **ID** from `postnitro audio list`, never a URL. Omit for no music. `--audio-id`, its older name, still works.
- `--background-music-volume <0-100>` — the music's volume (default 100). It's lowered to 30% while the voiceover speaks.
- `--voiceover` — an **AI voiceover**: the AI writes a spoken line for every scene and records it, with its words as captions. `--voice <name>` (`alloy`, `ash`, `ballad`, `coral` (default), `echo`, `fable`, `nova`, `onyx`, `sage`, `shimmer`, `verse`) and `--voice-tone <tone>` (`upbeat` (default), `calm`, `professional`, `storyteller`, or your own words, up to 80 characters) imply it; `--no-captions` hides the captions. No script is taken. Each scene lasts as long as its line. It costs the plan's **AI tokens** (the script's, and 5,000 a minute of audio), not API credits, and is best-effort: with the tokens used up the video is made without it, and the status's `VOICEOVER` step says why. On `post edit`, a narrated video is narrated again in its voice and tone; `--no-voiceover` takes it off.
- **There is no length to set**: a video runs as long as its motion takes; the output's `duration` gives it in seconds. Up to the plan's limit (2:00 on Starter, 3:00 on Creator, 5:00 on Creator+, 7:00 on Team, 10:00 on Team+, Agency and Enterprise) it renders as an MP4. A longer one fails as an MP4 but keeps its design: the error gives its `designId` and `editorUrl`, to shorten it (fewer slides) in the editor. `--video-duration` from older versions is accepted and ignored.
- Rendering a video takes longer than a carousel — typically 15-45s with `--wait` and `MP4`, longer for designs with GIFs.
- The video's length and audio are reused automatically when it's later scheduled as a reel.

#### AI image generation — `--generate-images` (any post type, any source)

Opt in to have AI generate images and bake them into the design before rendering. Works on **all six** create commands (and both one-shot commands) — carousels, images, and videos alike. Requires an `--image-context` brief:

```bash
postnitro carousel generate --context "How scheduling saves marketers time" \
  --generate-images --image-context "upbeat and professional, product-focused" \
  --image-placement auto --image-strategy all --wait
```

- `--image-context <text>` — **required** when generating images: a short visual brief for the image prompts
- `--image-placement auto|background|in-line` (default `auto` — AI decides per slide)
- `--image-strategy strategic|all` (`strategic` ≈ 50% of slides, default; `all` = every eligible slide)

**Best-effort:** the post still completes if images fail or aren't permitted. With `--wait`, the result carries an `imageGeneration` field (the `GENERATE_IMAGES` step); if its `status` is `FAILED`, its `message` explains why (e.g. free plan can't generate AI images, or the org is over its AI-image quota). AI images bill against the org's **separate AI-image quota**, not the post's slide credits, and add latency. Without `--wait`, the same step shows up in `status` logs.

#### Infographic layout — `import` only

On either `import` command, set `layoutType: "infographic"` on a slide (with a `layoutConfig`) to render data columns (max 3) instead of an image. Every column and content item needs a caller-provided `id`, and each item `description` is an HTML string. See `carousel import-template` / `image import-template` for the full schema.

### 3. Check status / get output (only if you didn't use `--wait`)

```bash
postnitro carousel status <embedPostId>   # progress + step logs; poll until COMPLETED
postnitro carousel output <embedPostId>   # final file URL(s) + designId + editorUrl
```
(`image status` / `image output` and `video status` / `video output` work identically for those post types.)

Output is a PDF (single URL), PNG (one URL per slide), or MP4 (single URL) in `data`, plus the `designId` and `editorUrl`. Those can be handed to another tool — e.g. a different scheduler — to publish on platforms PostNitro doesn't cover. With `--response-type DESIGN` there's no rendered file, so `data`/`mimeType`/`outputType` are omitted (you still get `designId` and `editorUrl`).

### 4. Schedule the design to social accounts

```bash
postnitro social list   # get account IDs + platforms

postnitro schedule create \
  --status SCHEDULED \
  --scheduled-at "2026-12-31T13:00:00Z" \
  --design-id <designId> \
  --selected-accounts '["<socialAccountId>"]' \
  --linkedin-post-settings '{"postType":"document","postTitle":"5–90 char title"}' \
  --post-content '{"common":"Caption with #hashtags"}'
```

Pass the settings flag for each platform among `--selected-accounts`: `--linkedin-post-settings`, `--instagram-post-settings`, `--tiktok-post-settings`, `--threads-post-settings`, `--facebook-post-settings`, `--pinterest-post-settings` (shapes in [references/cli-reference.md](references/cli-reference.md)). For a Facebook Page:

```bash
postnitro schedule create \
  --status SCHEDULED \
  --scheduled-at "2026-12-31T13:00:00Z" \
  --design-id <designId> \
  --selected-accounts '["<facebookPageAccountId>"]' \
  --facebook-post-settings '{"postType":"carousel"}' \
  --post-content '{"facebook":"Caption with #hashtags"}'
```

For a Pinterest board (each connected board is its own account):

```bash
postnitro schedule create \
  --status SCHEDULED \
  --scheduled-at "2026-12-31T13:00:00Z" \
  --design-id <designId> \
  --selected-accounts '["<pinterestBoardAccountId>"]' \
  --pinterest-post-settings '{"postType":"carousel","title":"Pin title","link":"https://example.com"}' \
  --post-content '{"pinterest":"Pin description with #hashtags"}'
```

### 5. One-shot: create + schedule

Create and schedule in a single call — `generate-and-schedule` (AI writes it) or `import-and-schedule` (your own content). Both accept the schedule flags from step 4, `--post-type CAROUSEL|IMAGE|VIDEO` (with `--motion-style`/`--sequence`/`--background-music-id`/`--voiceover` for a video), and the AI-image options from step 2. If creation succeeds but scheduling fails, the error returns the `designId` so you can retry `schedule create` without re-creating (or re-spending credits).

```bash
# AI-generated
postnitro generate-and-schedule \
  --context "topic" --type text \
  --status SCHEDULED --scheduled-at "2026-12-31T13:00:00Z" \
  --selected-accounts '["<socialAccountId>"]' \
  --linkedin-post-settings '{"postType":"document","postTitle":"..."}' \
  --post-content '{"common":"..."}'

# Your own content — --slides (carousel array) or --slide (single image); --slides-file for a file.
# (Here --file is the SCHEDULE body, so slides come from --slides / --slides-file.)
postnitro import-and-schedule \
  --slides '{"slides":[ ... ]}' \
  --status SCHEDULED --scheduled-at "2026-12-31T13:00:00Z" \
  --selected-accounts '["<socialAccountId>"]' \
  --post-content '{"common":"..."}'
```

### 6. Edit a post you made

A post made through the API (generate or import) can be read back and changed **in place**, by its `embedPostId` (the one generate, import or an edit returned):

```bash
postnitro post get <embedPostId> > post.json      # its slides, in import's shape, with its brand (free)
# ...change the slides in post.json...
postnitro post edit <embedPostId> --file post.json --wait
```

- An edit **replaces every slide**: read first, and send back every slide to keep. `--file` takes `post get`'s output (it reads only `slides`), or the slides alone; `--slides` takes them inline — an array for a carousel or video, one object for an image.
- The design keeps its `designId` and name, and its template's look and size and its brand unless `--template-id`/`--brand-id` give new ones (a video its style and audio, unless `--motion-style`/`--sequence`/`--background-music-id`/`--voiceover` change them), so anything already scheduled with it shows the edit. No need to reschedule.
- `--response-type` defaults to `DESIGN` (saved defaults don't apply, nor a saved template or brand); `PDF`/`PNG`, or `MP4` for a video, re-render it. It's free on a v3 key, and costs 1 credit per slide sent on a v2 key.
- A post still being made has no design to read or edit yet: wait for `--wait` or `COMPLETED`. A slide whose title was turned off in the editor comes back without a `heading`; add one before sending it back.

## Common Patterns

### Pattern 1: LinkedIn thought-leadership carousel
```bash
postnitro carousel generate \
  --context "5 mistakes startups make with their LinkedIn strategy and how to fix each one" \
  --type text --instructions "Professional but conversational. One clear takeaway per slide." --wait
```

### Pattern 2: Repurpose a blog post
```bash
postnitro carousel generate --context "https://yourblog.com/posts/social-media-strategy-2026" \
  --type article --instructions "Extract the 5 most actionable points. Keep slide text concise." --wait
```

### Pattern 3: Repurpose an X thread
```bash
postnitro carousel generate --context "https://x.com/username/status/1234567890" \
  --type x --instructions "Maintain the original voice and key points" --wait
```

### Pattern 4: Data-driven infographic carousel
Import slides with `layoutType: "infographic"` body slides — see
[examples/import-infographics.json](examples/import-infographics.json).

### Pattern 5: Video reel with an audio track
```bash
AUDIO=$(postnitro audio list | jq -r '.audios[0].id')
postnitro video generate --context "3 habits that make remote teams faster" --type text \
  --response-type MP4 --motion-style bold --background-music-id "$AUDIO" --wait
```
A reel runs as long as its video and reuses its audio when scheduled, so `--post-settings` is
optional — omit it, or pass `'{"backgroundMusicId":"..."}'` to change the audio.

### Pattern 6: Audit one account's schedule
```bash
LINKEDIN=$(postnitro social list | jq -r 'first(.accounts[] | select(.platform=="linkedin").id)')
postnitro schedule list --from 2026-09-01 --to 2026-09-30 --accounts "$LINKEDIN"
```
`--accounts` filters the **posts**, not the accounts inside them: a post targeting LinkedIn
and Instagram is returned when you filter by either, and it still lists both accounts.

### Pattern 7: Generate → schedule to LinkedIn
```bash
DID=$(postnitro carousel generate --context "5 remote work habits" --type text --wait | jq -r .designId)
LINKEDIN=$(postnitro social list | jq -r 'first(.accounts[] | select(.platform=="linkedin").id)')
postnitro schedule create --status SCHEDULED --scheduled-at "2026-12-31T13:00:00Z" \
  --design-id "$DID" --selected-accounts "[\"$LINKEDIN\"]" \
  --linkedin-post-settings '{"postType":"document","postTitle":"5 remote work habits"}' \
  --post-content '{"common":"New carousel 🚀 #remotework"}'
```

### Pattern 8: Batch scheduling
```bash
DATES=("2026-02-14T09:00:00Z" "2026-02-15T09:00:00Z")
TOPICS=("Monday motivation 💪" "Tuesday tips 💡")
for i in "${!DATES[@]}"; do
  postnitro generate-and-schedule --context "${TOPICS[$i]}" --type text \
    --status SCHEDULED --scheduled-at "${DATES[$i]}" \
    --selected-accounts '["<socialAccountId>"]' \
    --linkedin-post-settings '{"postType":"document","postTitle":"Daily post"}'
done
```

### Pattern 9: See how last week's posts did
```bash
postnitro schedule list --from 2026-09-22 --to 2026-09-28 --with-analytics \
  | jq '.posts[] | {id, publishedAt, accounts: [.accounts[] | {socialAccountId, liveLink,
      trackingStatus: .analytics.trackingStatus, asOf: .analytics.latest.date,
      impressions: .analytics.latest.metrics.impressions,
      reactions: .analytics.latest.metrics.reactions,
      comments: .analytics.latest.metrics.comments}]}'
```
Analytics cover posts PostNitro published to LinkedIn or Pinterest, on the Creator+ and Team+
plans. Each account's `analytics` is the post's lifetime totals from the newest daily snapshot,
not a day-by-day trend; LinkedIn reports about a day behind, Pinterest about two. `analytics` is
`null` for an account with nothing collected (not published yet, or another platform), and a
`null` metric means the platform doesn't report it, never zero. On a plan without analytics the
command fails with `plan_not_supported`. For one post: `postnitro schedule get <id> --with-analytics`.

## Content Strategy Tips

- **LinkedIn**: professional tone, actionable insights, 6–10 slides, clear CTA. PDF carousels post as `postType: "document"` (needs a 5–90 char `postTitle`).
- **Instagram**: visual-first, concise text, 5–8 slides, storytelling arc. `postAsStory` for stories.
- **TikTok**: trendy, punchy, 4–7 slides, hook on slide 1.
- **X / Threads**: data-driven, 3–6 slides, provocative opening.
- **Facebook**: community-focused, 3–8 slides. Use `postType: "carousel"` to post every slide as one multi-photo post; `"link_carousel"` makes swipeable cards that all link to a `linkUrl` (2–10 slides, optional `callToAction` such as `LEARN_MORE`). Videos post as Reels (`"reel"`).
- **Pinterest**: evergreen, searchable, 2–5 slides in a 2:3 design. `postType: "carousel"` is a carousel Pin, `"image"` a single image Pin, `"reel"` a video Pin. Add an optional `title` (≤100 chars) and `link`; the caption becomes the Pin description (first 800 chars published).

## Common Gotchas

1. **Not authenticated** — run `postnitro auth status`; set a key before anything else.
2. **Scheduling with `embedPostId`** — use the **`designId`** from `--wait`/`carousel output`, never the `embedPostId`.
3. **`Scheduled at is in the past`** — `--scheduled-at` must be a future ISO-8601 datetime with a trailing `Z`.
4. **Invalid inline JSON** — wrap JSON flags in single quotes; the CLI validates before any network call.
5. **`Missing --brand-id ... multiple candidates`** — pass the ID or save a default with `defaults set`.
6. **LinkedIn `document` rejected** — `postType:"document"` needs a 5–90 char `postTitle`.
7. **Facebook `link_carousel` rejected or failing** — it needs a `linkUrl` (absolute http(s) URL) when scheduled and 2–10 slides, and Facebook only accepts its card images for links on a domain the Page's business has verified. When unsure, use `postType:"carousel"` (multi-photo, no link needed). Facebook accounts are Pages, and a design is required to schedule.
8. **Pinterest Pin rejected or failing** — `--pinterest-post-settings` (with `postType`) is required when a Pinterest board is selected and a design is attached, and a design is required to schedule. A `carousel` Pin takes 2–5 slides (1 slide publishes as an image Pin; more than 5 fails), `title` is max 100 chars, `link` must be an http(s) URL, and ultra-wide designs (wider than 21:9) are rejected. Pinterest accounts are boards — there is no board field.
9. **Empty post** — a scheduled post needs either `--design-id` or non-empty `--post-content`.
10. **Destructive commands** — `social disconnect`, `schedule delete`, `media delete` and `template delete` require `--yes`.
11. **`SCHEDULED` publishes live** — use `DRAFT` when unsure; confirm time/account with the user first.
12. **`responseType`** — the CLI defaults to `PDF` (pass `--response-type PNG` for individual slide images, or `DESIGN` to skip rendering and only create the design). Note: the underlying API now defaults to `DESIGN` when omitted, but the CLI always sends `PDF` explicitly, so CLI behavior is unchanged.
13. **What it costs depends on the key** — a v3 key has no credits: import and edit are free, and AI generation takes the plan's AI tokens (usually 1,000 to 6,000 for a short post). A v2 key takes API credits: AI generation ≈ 2/slide, import and edit ≈ 1/slide. Warn before large batches.
14. **An edit drops slides you didn't send** — `post edit` replaces them all. Start from `post get`.

## Pricing

The API requires a **paid subscription** — there is no free tier, and free accounts cannot call it. See **https://postnitro.ai/plans** for current plans.

- **v3 keys** (the Creator+ and Team+ plans, and any paid plan that still has an API credits pack): no API credits. Import, edits, templates and schedules are free; AI generation takes the plan's AI tokens, usually 1,000 to 6,000 for a short post (`aiTokens` in the answer); uploaded pictures count towards the plan's storage.
- **v2 keys** (until 1 March 2027): API credits, ~1 per slide imported or edited, ~2 per slide AI writes.

## Supporting Resources

**In this skill:**
- [references/cli-reference.md](references/cli-reference.md) — complete command, platform-settings, and slide-schema reference
- [examples/EXAMPLES.md](examples/EXAMPLES.md) — ready-to-use import & schedule JSON (`import-default.json`, `import-infographics.json`, `schedule-post.json`)

**Full project docs (GitHub):**
- [README](https://github.com/postnitro/postnitro-agent#readme) — full command reference
- [QUICK_START.md](https://github.com/postnitro/postnitro-agent/blob/main/QUICK_START.md) — zero to a scheduled carousel in minutes
- [HOW_TO_RUN.md](https://github.com/postnitro/postnitro-agent/blob/main/HOW_TO_RUN.md) — install & run methods
- [PLATFORM_SETTINGS.md](https://github.com/postnitro/postnitro-agent/blob/main/PLATFORM_SETTINGS.md) — platform settings schemas
- [FEATURES.md](https://github.com/postnitro/postnitro-agent/blob/main/FEATURES.md) — full feature list
- Per-command help: `postnitro <command> <subcommand> --help`

## Quick Reference

```bash
# Auth (do this first)
postnitro auth set-key pn-xxxx | postnitro auth status | export POSTNITRO_API_KEY=pn-xxxx

# Discover + defaults
postnitro template list | brand list | preset list | social list
postnitro defaults set --template-id <id> --brand-id <id> --preset-id <id> --response-type PDF

# Create (async — use --wait; result has designId + editorUrl)
# --response-type PDF|PNG|DESIGN (DESIGN skips rendering; CLI default is PDF)
# Optional AI images (any generate/import): --generate-images --image-context "brief" [--image-placement auto|background|in-line] [--image-strategy strategic|all]
postnitro carousel generate --context "topic|url" --type text|article|x [--instructions "..."] --wait
postnitro carousel import (--slides '{"slides":[...]}' | --file ./slides.json) --wait
postnitro carousel status <embedPostId>        # if not using --wait
postnitro carousel output <embedPostId>        # file URLs + designId + editorUrl

# Single-image posts (mirror carousel; import takes ONE slide object, not an array)
postnitro image generate --context "topic|url" --type text|article|x --wait
postnitro image import (--slide '{"heading":"..."}' | --file ./slide.json) --wait

# Videos (animated by default; MP4 or DESIGN only; no length to set)
postnitro video generate --context "topic|url" --response-type MP4 [--motion-style <name|id>] [--sequence <id>] [--background-music-id <id>] [--background-music-volume <0-100>] [--voiceover] [--voice <name>] [--voice-tone <tone>] [--no-captions] --wait
postnitro video import --file ./scenes.json --response-type MP4 --wait
postnitro motion styles | postnitro motion sequences   # ids for --motion-style / --sequence

# Read & edit a post made through the API, in place (by embedPostId)
postnitro post get <embedPostId>
postnitro post edit <embedPostId> (--file ./post.json | --slides '<json>') [--template-id <id>] [--brand-id <id>] --wait

# Schedule (date REQUIRED + future; use designId, not embedPostId)
postnitro schedule create --status SCHEDULED|DRAFT --scheduled-at "<iso>" --design-id <id> \
  --selected-accounts '["<id>"]' --linkedin-post-settings '{"postType":"document","postTitle":"..."}' \
  --post-content '{"common":"caption"}'
postnitro schedule create --status SCHEDULED --scheduled-at "<iso>" --design-id <id> \
  --selected-accounts '["<facebookPageId>"]' --facebook-post-settings '{"postType":"carousel"}' \
  --post-content '{"facebook":"caption"}'
postnitro schedule create --status SCHEDULED --scheduled-at "<iso>" --design-id <id> \
  --selected-accounts '["<pinterestBoardId>"]' --pinterest-post-settings '{"postType":"carousel","title":"...","link":"https://..."}' \
  --post-content '{"pinterest":"caption"}'
postnitro schedule list --from "<date>" --to "<date>" [--with-analytics] | get <id> [--with-analytics] | delete <id> --yes

# One-shot: create + schedule (both take --post-type + AI-image flags)
postnitro generate-and-schedule --context "topic" --status SCHEDULED --scheduled-at "<iso>" ...
postnitro import-and-schedule --slides '{"slides":[...]}' --status SCHEDULED --scheduled-at "<iso>" ...   # or --slide for image
```

## Tips for the Agent

- Always confirm authentication (`postnitro auth status`) before running any other command. Never fabricate an API key — ask the user.
- Prefer `--wait` so one call returns the finished output and `designId`.
- Discover IDs with the `list` commands; save workspace defaults with `defaults set` so later calls stay short.
- **Schedule with the `designId`, not the `embedPostId`.**
- For `--type article`/`x`, `--context` must be a URL. For plain text, use `--type text`.
- `responseType` defaults to PDF in the CLI — pass `--response-type PNG` for individual slide images, or `DESIGN` to skip rendering when you only need the `designId`/`editorUrl` (e.g. for scheduling).
- `--scheduled-at` must be a **future** ISO-8601 datetime (trailing `Z`).
- `status: SCHEDULED` creates a **live** post that will publish — confirm the time and account with the user, or use `DRAFT` when unsure.
- Parse stdout as JSON; on failure read `.error.message` from stderr and fix the inputs.
- To answer "how did my posts do?", read them back with `--with-analytics` (Pattern 9) rather than guessing from publish status.
- Warn about costs before large batches (AI generation takes AI tokens on a v3 key, ~2 credits a slide on a v2 key).
- If the user doesn't specify a platform, suggest LinkedIn (most common carousel use case) and remember PDF carousels post there as `document`.
