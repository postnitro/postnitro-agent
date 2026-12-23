import type { ScheduledPostRequest } from "./types.js";

/**
 * Soft warnings for a scheduled-post request. Notably: a post that carries media
 * post-type settings but no attached design produces a caption-only post that
 * "looks done" — flag it so callers don't silently ship a post missing its carousel/image.
 */
export function scheduleWarnings(req: ScheduledPostRequest): string[] {
  const warnings: string[] = [];
  const hasDesign = [req.designId, req.v3DesignId].some((id) => typeof id === "string" && id.length > 0);
  const withMedia: string[] = [];
  if (req.instagramPostSettings) withMedia.push(`Instagram (${req.instagramPostSettings.postType})`);
  if (req.tiktokPostSettings) withMedia.push(`TikTok (${req.tiktokPostSettings.postType})`);
  if (req.linkedinPostSettings) withMedia.push(`LinkedIn (${req.linkedinPostSettings.postType})`);
  if (req.threadsPostSettings) withMedia.push(`Threads (${req.threadsPostSettings.postType})`);
  if (req.facebookPostSettings) withMedia.push(`Facebook (${req.facebookPostSettings.postType})`);
  if (req.pinterestPostSettings) withMedia.push(`Pinterest (${req.pinterestPostSettings.postType})`);
  if (!hasDesign && withMedia.length > 0) {
    warnings.push(
      `No design is attached (designId is null), but these platforms specify a media post type: ${withMedia.join(", ")}. ` +
        `The post will have captions but no carousel/image. Attach a design via designId, or add one later in the dashboard.`
    );
  }

  const li = req.linkedinPostSettings;
  if (req.status === "SCHEDULED" && li?.postType === "document") {
    const title = (li.postTitle ?? "").trim();
    if (title.length < 5 || title.length > 90) {
      warnings.push(
        "LinkedIn postType is 'document' but postTitle is missing or not 5-90 characters — scheduling will be rejected until a valid title is provided."
      );
    }
  }

  const fb = req.facebookPostSettings;
  if (req.status === "SCHEDULED" && fb?.postType === "link_carousel" && !(fb.linkUrl ?? "").trim()) {
    warnings.push(
      "Facebook postType is 'link_carousel' but linkUrl is missing — scheduling will be rejected until an http(s) link is provided."
    );
  }

  const pin = req.pinterestPostSettings;
  if (pin && (pin.title ?? "").trim().length > 100) {
    warnings.push("Pinterest title is longer than 100 characters — scheduling will be rejected until it is shortened.");
  }
  const pinCaption = pin ? (req.postContent?.pinterest ?? req.postContent?.common) : undefined;
  if (pinCaption && pinCaption.length > 800) {
    warnings.push("Pinterest caption is longer than 800 characters — only the first 800 are published as the Pin description.");
  }
  return warnings;
}

/** LinkedIn document posts require a 5–90 char postTitle. Derive one from the design name when the caller didn't supply it. */
export function deriveDocumentTitle(name: string | undefined): string {
  const base = (name || "").trim() || "Carousel Document";
  const clamped = base.length > 90 ? base.slice(0, 90).trim() : base;
  return clamped.length >= 5 ? clamped : `${clamped} Document`.slice(0, 90);
}
