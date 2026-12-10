# PostNitro CLI — Skill Examples

Ready-to-use files for the `postnitro` skill. Authenticate first
(`postnitro auth set-key pn-...` or `export POSTNITRO_API_KEY=pn-...`).

## Files

| File | What it is | Use with |
|------|------------|----------|
| [import-default.json](import-default.json) | Basic 4-slide import (starting / body / body / ending) | `carousel import` |
| [import-infographics.json](import-infographics.json) | Import with `grid` and `cycle` infographic body slides | `carousel import` |
| [import-video.json](import-video.json) | 4-scene video import — background image, inline image, and an infographic scene (same slide array as a carousel) | `video import` |
| [schedule-post.json](schedule-post.json) | A full `schedule` body (designId + accounts + caption + LinkedIn settings) | `schedule create --file` |

## Import a carousel

```bash
# From a file
postnitro carousel import --file examples/import-default.json --wait

# With infographic slides
postnitro carousel import --file examples/import-infographics.json --wait

# Same JSON inline (overrides --file)
postnitro carousel import --slides "$(cat examples/import-default.json)" --wait
```

## Import a video

Scenes use the same slide array as a carousel — one slide per scene. A video comes animated
and runs as long as its motion takes; ask for `MP4` when you want the rendered file back.

```bash
# Rendered MP4, animated, silent
postnitro video import --file examples/import-video.json \
  --response-type MP4 --wait

# In a bolder style, with an audio track (IDs come from `postnitro audio list`, never a URL)
AUDIO=$(postnitro audio list | jq -r '.audios[0].id')
postnitro video import --file examples/import-video.json \
  --response-type MP4 --motion-style bold --background-music-id "$AUDIO" --wait

# A saved style and sequence (ids from `postnitro motion styles` / `postnitro motion sequences`)
postnitro video import --file examples/import-video.json \
  --motion-style <styleId> --sequence <sequenceId> --response-type MP4 --wait

# Design only — no render; finish it in the video maker
postnitro video import --file examples/import-video.json --wait
```

A scene holds anything a carousel slide does — `image`, `background_image`, and
`layoutType: "infographic"` all work, which is why this example uses one of each.

**Want actual motion?** Point an `image` or `background_image` at a **`.gif`** (or use a
template whose elements carry animations). The API renders those through its enhanced
video pipeline, which captures the movement; without a GIF or animations you get a
static scene-by-scene video. Expect the enhanced render to take longer than the
15-45s a plain one does.

## Generate with AI (no JSON file needed — flags only)

```bash
postnitro carousel generate --context "5 LinkedIn growth tips" --type text --wait
postnitro carousel generate --context "https://yourblog.com/post" --type article --wait
postnitro carousel generate --context "https://x.com/user/status/123" --type x --wait

# A video instead — each AI-written slide becomes a scene
postnitro video generate --context "3 habits that make remote teams faster" \
  --response-type MP4 --wait
```

## Edit a post you made

An edit replaces every slide in place, so start from what's there. The design keeps its
`designId`, so anything scheduled with it shows the edit. `--template-id` or `--brand-id` moves
it to another template or brand at the same time.

```bash
postnitro post get <embedPostId> > post.json
# change post.json's "slides" (keep every slide you want), then:
postnitro post edit <embedPostId> --file post.json --response-type PDF --wait

# An image post's one slide, inline
postnitro post edit <embedPostId> --slides '{"heading":"New headline","description":"Now with more"}'
```

## Schedule a finished design

Edit `schedule-post.json` (set a real `designId` from the import/generate output and a real
`socialAccountId` from `postnitro social list`), then:

```bash
postnitro schedule create --file examples/schedule-post.json
```

Inline flags override any field in the file, e.g. change the time without editing the file:

```bash
postnitro schedule create --file examples/schedule-post.json --scheduled-at "2027-01-15T09:00:00Z"
```

## End-to-end (capture designId → schedule)

```bash
DID=$(postnitro carousel import --file examples/import-infographics.json --wait | jq -r .designId)
LINKEDIN=$(postnitro social list | jq -r 'first(.accounts[] | select(.platform=="linkedin").id)')
postnitro schedule create --status SCHEDULED --scheduled-at "2026-12-31T13:00:00Z" \
  --design-id "$DID" --selected-accounts "[\"$LINKEDIN\"]" \
  --linkedin-post-settings '{"postType":"document","postTitle":"Remote Work, Done Right"}' \
  --post-content '{"common":"New carousel 🚀 #remotework"}'
```

## Schedule to a Facebook Page

Facebook accounts are Pages (`accountType: "page"`). `carousel` posts every slide as one
multi-photo post:

```bash
DID=$(postnitro carousel import --file examples/import-infographics.json --wait | jq -r .designId)
PAGE=$(postnitro social list | jq -r 'first(.accounts[] | select(.platform=="facebook").id)')
postnitro schedule create --status SCHEDULED --scheduled-at "2026-12-31T13:00:00Z" \
  --design-id "$DID" --selected-accounts "[\"$PAGE\"]" \
  --facebook-post-settings '{"postType":"carousel"}' \
  --post-content '{"facebook":"New carousel 🚀 #remotework"}'
```

For swipeable cards that link to your site, use `link_carousel` (2–10 slides; the link's domain
must be verified for the Page's business in Meta Business Settings):

```bash
postnitro schedule create --status SCHEDULED --scheduled-at "2026-12-31T13:00:00Z" \
  --design-id "$DID" --selected-accounts "[\"$PAGE\"]" \
  --facebook-post-settings '{"postType":"link_carousel","linkUrl":"https://example.com","callToAction":"LEARN_MORE","useSlideTitles":true}' \
  --post-content '{"facebook":"Read the full guide 👉"}'
```

## Schedule to a Pinterest board

Pinterest accounts are boards (`accountType: "board"`); each connected board is its own
account, so choose the board by its account ID. `carousel` publishes a carousel Pin (2–5
slides), `image` a single image Pin, `reel` a video Pin. A 2:3 design works best:

```bash
DID=$(postnitro carousel import --file examples/import-infographics.json --wait | jq -r .designId)
BOARD=$(postnitro social list | jq -r 'first(.accounts[] | select(.platform=="pinterest").id)')
postnitro schedule create --status SCHEDULED --scheduled-at "2026-12-31T13:00:00Z" \
  --design-id "$DID" --selected-accounts "[\"$BOARD\"]" \
  --pinterest-post-settings '{"postType":"carousel","title":"Remote work, done right","link":"https://example.com/guide"}' \
  --post-content '{"pinterest":"5 habits of high-performing remote teams #remotework"}'
```

The `pinterest` caption becomes the Pin description (only the first 800 characters are
published). `title` (max 100 characters) and `link` are optional.

## Audio tracks

```bash
postnitro audio list                    # ids for --background-music-id / postSettings.backgroundMusicId
postnitro audio delete <audioId> --yes  # destructive; refused while a scheduled post uses it
```

Uploading audio happens in the PostNitro app — the CLI lists and deletes only. An empty
`audios` array means there's nothing uploaded yet; create the video without `--background-music-id`.

## What's scheduled on one account

```bash
LINKEDIN=$(postnitro social list | jq -r 'first(.accounts[] | select(.platform=="linkedin").id)')
postnitro schedule list --from 2026-09-01 --to 2026-09-30 --accounts "$LINKEDIN"
```

## How did last week's posts do?

Read the week back with `--with-analytics`. This keeps the accounts that have numbers, names
each one's platform from `social list`, and puts the most impressions first:

```bash
PLATFORMS=$(postnitro social list | jq '[.accounts[] | {key: .id, value: .platform}] | from_entries')
postnitro schedule list --from 2026-12-01T00:00:00Z --to 2026-12-07T23:59:59Z --with-analytics \
  | jq --argjson platforms "$PLATFORMS" '[.posts[] | . as $post | .accounts[]
      | select(.analytics.latest != null)
      | {post: $post.designName, platform: $platforms[.socialAccountId], liveLink,
         asOf: .analytics.latest.date,
         impressions: .analytics.latest.metrics.impressions,
         reactions: .analytics.latest.metrics.reactions,
         comments: .analytics.latest.metrics.comments,
         saves: .analytics.latest.metrics.saves}]
    | sort_by(-(.impressions // 0))'
```

Each row is one post on one account:

```json
[
  {
    "post": "5 remote work habits",
    "platform": "linkedin",
    "liveLink": "https://www.linkedin.com/feed/update/urn:li:share:...",
    "asOf": "2026-12-09",
    "impressions": 1840,
    "reactions": 64,
    "comments": 9,
    "saves": 2
  }
]
```

- `latest` is the post's lifetime totals from the newest daily snapshot, not a trend. `asOf` is
  the day that snapshot is for.
- Only LinkedIn and Pinterest have analytics. Other accounts, and posts not published yet, get
  `analytics: null`. A post with nothing collected yet has `latest: null`. The `select` drops both.
- A `null` metric means the platform doesn't report it, not zero. `// 0` only sorts it last.
- Every metric is in `.analytics.latest.metrics`: swap in `reach`, `shares`, `clicks`,
  `outboundClicks` and the rest.
- On a plan without analytics the command fails with 403 `plan_not_supported` (JSON on stderr).
  Without `--with-analytics` it works as before.

One post:

```bash
postnitro schedule get <scheduledPostId> --with-analytics \
  | jq '.post.socialAccounts[] | {socialAccountId, liveLink, analytics}'
```

See [../references/cli-reference.md](../references/cli-reference.md) for the full command and schema reference.
