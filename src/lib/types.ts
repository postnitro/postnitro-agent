export interface PostNitroApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface InitiateResponseData {
  embedPostId: string;
  status: "PENDING";
}

export interface AiGenerationConfig {
  type: "text" | "article" | "x";
  context: string;
  instructions?: string;
}

/** Post kind. Must be sent uppercase — the API rejects lowercase values. */
export type PostType = "CAROUSEL" | "IMAGE" | "VIDEO";

/**
 * Output format. `DESIGN` skips rendering (no PDF/PNG/MP4 artifact) and just creates
 * the editable design — faster/lighter for scheduling and editor-based flows.
 * `MP4` is VIDEO-only, and VIDEO accepts nothing but `MP4` or `DESIGN`.
 */
export type ResponseType = "PDF" | "PNG" | "DESIGN" | "MP4";

/** The two formats a VIDEO post can be produced as. */
export type VideoResponseType = "MP4" | "DESIGN";

/**
 * What may be stored as a saved default. MP4 is excluded deliberately: it only
 * applies to VIDEO posts, so saving it would break every carousel and image
 * call. The video commands take it per call instead — which is also why the
 * resolvers never have to handle a saved MP4.
 */
export type SavedResponseType = Exclude<ResponseType, "MP4">;

/**
 * A VIDEO post's motion and audio, all optional: a video is animated without
 * them, and runs as long as its motion takes (no length is set). Rejected for
 * other post types.
 */
export interface VideoSettings {
  /** A built-in style's name (`clean`, `bold`, ...) or a saved style's id. From `postnitro motion styles`. */
  motionStyle?: string;
  /** A saved sequence's id: its animations on every slide, over the style. From `postnitro motion sequences`. */
  sequenceId?: string;
  /** The background music: a media id from `postnitro audio list` — an id, not a URL. */
  backgroundMusicId?: string;
  /** The music's volume, 0 to 100; lowered to 30% under narration. */
  backgroundMusicVolume?: number;
  /** The older name of `backgroundMusicId`, still taken by the API. */
  audioId?: string;
  /** An AI voiceover, written and recorded for every scene; `false`, on an edit, takes it off. */
  voiceover?: { voice?: string; tone?: string; captions?: boolean } | false;
}

export type ImagePlacement = "auto" | "background" | "in-line";
export type ImageStrategy = "strategic" | "all";

/**
 * Opt-in AI image generation. Sending this object enables it (best-effort);
 * omit it entirely to leave images off. Only these three fields are accepted —
 * `editorType`, image model, and copy config are resolved server-side.
 */
export interface GenerateImagesConfig {
  /** Topic/brief guiding the image prompts. On generate, falls back to `aiGeneration.context`. */
  context?: string;
  /** `auto` (AI decides per slide), `background`, or `in-line`. Default `auto`. */
  imagePlacement?: ImagePlacement;
  /** `strategic` (~50% of slides) or `all` (every eligible slide). Default `strategic`. */
  imageStrategy?: ImageStrategy;
}

/** Colours and fonts over a v3 design's template and brand (v3 keys only). */
export interface ThemeInput {
  colors?: Partial<Record<"background" | "surface" | "card" | "text" | "muted" | "primary" | "accent", string>>;
  fonts?: Partial<Record<"heading" | "body", string>>;
}

/** What only a v3 key takes on generate, import and edit. */
export interface V3Extras {
  theme?: ThemeInput;
  /** Generate only: how many slides Nitro AI makes (1 to 20; 5 by default). */
  slideCount?: number;
  /** Generate and import: the post's aspect ratio, over its template's; left out, the template's, or 4:5. */
  aspectRatio?: "1:1" | "4:5" | "3:4" | "2:3" | "9:16" | "4:3" | "16:9";
}

export interface V3Template {
  id: string;
  name: string;
  postType: PostType;
  previewUrl: string | null;
  scope: string;
  size?: { w: number; h: number };
  theme?: { colors: Record<string, string>; fonts: Record<string, string> };
  slides?: Array<{ number: number; preset: string | null; name: string | null }>;
}

export interface UploadedMedia {
  id: string;
  url: string;
  mimeType: string;
  size: number;
}

/** The workspace's media library, newest first, and what the organization's uploads take of its plan's storage. */
export interface MediaList {
  media: Array<{ id: string; url: string; type: string; name?: string; size: number | null; counted: boolean; createdAt: string }>;
  total: number;
  storage: { usedBytes: number; limitBytes: number };
}

export interface GenerateRequest extends V3Extras {
  postType: PostType;
  requestorId?: string;
  /** Required on a v2 key; a v3 key works without (the type's starting slides, no brand, no preset). */
  templateId?: string;
  brandId?: string;
  presetId?: string;
  responseType?: ResponseType;
  aiGeneration: AiGenerationConfig;
  generateImages?: GenerateImagesConfig;
  /** VIDEO posts only. */
  videoSettings?: VideoSettings;
}

export interface Slide {
  type: "starting_slide" | "body_slide" | "ending_slide";
  heading: string;
  sub_heading?: string;
  description?: string;
  image?: string;
  background_image?: string;
  /** v3 keys: the slide's own background colour or gradient. */
  background_color?: string;
  /** v3 keys: the slide's own text colour. */
  text_color?: string;
  cta_button?: string;
  layoutType?: "default" | "infographic";
  layoutConfig?: InfographicLayoutConfig;
}

export interface InfographicLayoutConfig {
  hasHeader?: boolean;
  columnCount?: 1 | 2 | 3;
  displayCounterAs?: "none" | "counter";
  columnDisplay?: "cycle" | "grid";
  columnData?: InfographicColumnData[];
}

export interface InfographicColumnData {
  /** Caller-provided and required — the API stores it as-is (not auto-generated). */
  id: string;
  header: string;
  content: InfographicContentItem[];
}

export interface InfographicContentItem {
  /** Caller-provided and required — the API stores it as-is (not auto-generated). */
  id: string;
  title: string;
  /** HTML string, e.g. `<p dir="ltr">Description</p>`. */
  description: string;
  icon?: string | null;
  titleEnabled?: boolean;
  descriptionEnabled?: boolean;
}

/**
 * A single IMAGE slide. Restricted field set — the API returns a 422 for any
 * field outside this list (notably `type` is NOT allowed). `layoutType`/`layoutConfig`
 * ARE allowed, for the infographic layout.
 */
export interface ImageSlide {
  heading: string;
  sub_heading?: string;
  description?: string;
  cta_button?: string;
  image?: string;
  background_image?: string;
  /** v3 keys: the slide's own background colour or gradient. */
  background_color?: string;
  /** v3 keys: the slide's own text colour. */
  text_color?: string;
  layoutType?: "default" | "infographic";
  layoutConfig?: InfographicLayoutConfig;
}

export interface ImportCarouselRequest extends V3Extras {
  postType: "CAROUSEL";
  requestorId?: string;
  templateId?: string;
  brandId?: string;
  responseType?: ResponseType;
  /** CAROUSEL takes an array of typed slides (1 starting, ≥1 body, 1 ending). */
  slides: Slide[];
  generateImages?: GenerateImagesConfig;
}

/**
 * VIDEO shares the carousel import shape — an array of typed slides, one per
 * scene — plus `videoSettings` for the render.
 */
export interface ImportVideoRequest extends V3Extras {
  postType: "VIDEO";
  requestorId?: string;
  templateId?: string;
  brandId?: string;
  responseType?: ResponseType;
  slides: Slide[];
  generateImages?: GenerateImagesConfig;
  videoSettings?: VideoSettings;
}

export interface ImportImageRequest extends V3Extras {
  postType: "IMAGE";
  requestorId?: string;
  templateId?: string;
  brandId?: string;
  responseType?: ResponseType;
  /** IMAGE takes a single slide object (not an array). */
  slides: ImageSlide;
  generateImages?: GenerateImagesConfig;
}

/** Shape is strictly enforced per `postType`: array for CAROUSEL/VIDEO, object for IMAGE. */
export type ImportRequest = ImportCarouselRequest | ImportVideoRequest | ImportImageRequest;

export interface PostStatusData {
  embedPostId: string;
  embedPost: {
    id: string;
    postType: string;
    status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
    createdAt: string;
    updatedAt: string;
  };
  logs: Array<{
    id: string;
    embedPostId: string;
    step: string;
    status: string;
    message: string;
    timestamp: string;
  }>;
}

export interface PostOutputData {
  embedPost: {
    id: string;
    postType: string;
    responseType: ResponseType;
    status: string;
    credits: number;
    createdAt: string;
    updatedAt: string;
  };
  result: {
    designId?: string;
    name: string;
    size: { id: string; dimensions: { width: number; height: number } };
    /** Deep link to open the design in the editor. Null if it can't be resolved. Present for all response types. */
    editorUrl?: string | null;
    // Rendered-artifact fields — present for PDF, PNG, and MP4. DESIGN omits them.
    type?: string;
    mimeType?: string;
    /** A single URL for PDF and MP4 (one artifact each); one URL per slide for PNG. */
    data?: string | string[];
    /** A video's length in seconds: as long as its motion takes. */
    duration?: number;
  };
}

/**
 * A motion style or sequence as the API lists it: a built-in style by its name,
 * a saved one by its id.
 */
export interface MotionTemplateItem {
  id: string;
  name: string;
  builtIn: boolean;
  /** One line on how it moves. */
  summary: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * A post made through the API, its design read back in the shape import takes
 * (`GET /post/{embedPostId}`), with its brand's details.
 */
export interface DesignContent {
  /** The post's id, as asked for. */
  embedPostId: string;
  /** The design's id, the one scheduling takes. */
  designId: string;
  postType: PostType;
  name: string;
  size: unknown;
  brand: Record<string, unknown> | null;
  /** An array of typed slides for CAROUSEL and VIDEO; one object, with no `type`, for IMAGE. */
  slides: Slide[] | ImageSlide;
  /** VIDEO only, when it has them. */
  videoSettings?: {
    motionStyle?: string;
    backgroundMusicId?: string;
    backgroundMusicVolume?: number;
    voiceover?: { voice: string; tone: string; captions: boolean };
  };
  editorUrl: string | null;
}

/**
 * An edit (`POST /post/edit`): every slide of a post made through the API
 * replaced in place, as import takes them for its post type, the post named by
 * its embedPostId (its own or an edit's). Its design keeps its designId, name,
 * look, size and brand.
 */
export interface EditPostRequest extends V3Extras {
  embedPostId: string;
  slides: Slide[] | ImageSlide;
  /** A new template or brand for the design; omitted, it keeps its own. */
  templateId?: string;
  brandId?: string;
  responseType?: ResponseType;
  requestorId?: string;
  generateImages?: GenerateImagesConfig;
  /** VIDEO only: a new style, sequence or audio, field by field. */
  videoSettings?: VideoSettings;
}

export interface TemplateItem {
  id: string;
  name: string;
  size: { id: string; dimensions: { width: number; height: number } };
  /** On a v3 key: 3, or 2 for a classic editor's template, which still works, in its look. */
  version?: number;
  deprecated?: boolean;
}

export interface BrandItem {
  id: string;
  name: string;
  image: string;
  handle: string;
  isCompanyDetail: boolean;
  showHandle: boolean;
  showImage: boolean;
  showName: boolean;
}

export interface PresetItem {
  id: string;
  socialPlatform: string;
  tone: string;
  audience: string;
  language: string;
  slides: number;
  model: string;
}

// ============================================================
// Brands
// ============================================================

export interface BrandInput {
  name: string;
  handle: string;
  image: string;
  isCompanyDetail: boolean;
  showName: boolean;
  showHandle: boolean;
  showImage: boolean;
  /** v3 keys only: the brand's colours and fonts, over a v3 template's; null clears it. */
  theme?: ThemeInput | null;
}

// ============================================================
// Audio
// ============================================================

/**
 * An audio file in the workspace. Uploaded in the PostNitro app — the API only
 * lists and deletes. `id` is what `videoSettings.audioId` (video posts) and
 * `postSettings.audioId` (reels) expect.
 */
export interface AudioItem {
  id: string;
  name: string;
  url: string;
  /** Track length in seconds, when the uploader recorded one. */
  duration: number | null;
  artistName: string | null;
  source: string;
  createdAt: string;
}

// ============================================================
// Social accounts
// ============================================================

export type SocialPlatform = "linkedin" | "instagram" | "tiktok" | "threads" | "facebook" | "pinterest";

export interface SocialAccountSummary {
  id: string;
  platformType: string;
  accountHandle: string;
  accountType?: string;
  accountName: string;
  accountLogo: string;
  accessTokenStatus: string;
}

export interface SocialAccountsData {
  socialAccounts: Record<SocialPlatform, SocialAccountSummary[]>;
}

export interface SocialAccountDetail {
  id: string;
  organizationId: string;
  workspaceId: string;
  platformType: string;
  accountHandle: string;
  accountName: string;
  accountLogo: string;
  accessTokenStatus: string;
  tokenExpiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialAccountDetailData {
  socialAccount: SocialAccountDetail;
  usage: Array<{ status: string; _count: number }>;
}

// ============================================================
// Scheduling
// ============================================================

export type ScheduleStatus = "DRAFT" | "SCHEDULED";

export interface SchedulePostContent {
  common?: string;
  linkedin?: string;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  threads?: string;
  /** Becomes the Pin description; only the first 800 characters are published. */
  pinterest?: string;
}

export interface InstagramPostSettings {
  postType: "carousel" | "image" | "reel";
  postAsStory: boolean;
}

export interface TiktokPostSettings {
  postType: "carousel" | "reel";
  privacyLevel?: "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS" | "SELF_ONLY";
  canComment: boolean;
  canDuet?: boolean;
  canStitch?: boolean;
  autoAddMusic?: boolean;
  postTitle?: string | null;
  isBrandedContent: boolean;
  isYourBrand: boolean;
  isThirdPartyBrand: boolean;
  isAIGeneratedContent: boolean;
}

export interface LinkedinPostSettings {
  postType: "carousel" | "document" | "image" | "reel";
  postTitle?: string | null;
}

export interface ThreadsPostSettings {
  postType: "carousel" | "image" | "reel";
}

/**
 * 'carousel' is a multi-photo post; 'link_carousel' is swipeable link cards (2-10
 * slides), and the other fields apply to it only.
 */
export interface FacebookPostSettings {
  postType: "carousel" | "link_carousel" | "image" | "reel";
  linkUrl?: string;
  callToAction?: string | null;
  showEndCard?: boolean;
  useSlideTitles?: boolean;
  useSlideDescriptions?: boolean;
}

/**
 * Pinterest accounts are boards (each board is its own account). 'carousel' is a
 * carousel Pin (2-5 slides; 1 slide publishes as an image Pin), 'image' a single
 * image Pin, 'reel' a video Pin.
 */
export interface PinterestPostSettings {
  postType: "carousel" | "image" | "reel";
  /** Pin title, max 100 characters. */
  title?: string | null;
  /** Destination http(s) URL the Pin links to. */
  link?: string | null;
}

/**
 * A scheduled reel's music. Optional: when omitted, the API takes the music the
 * attached design was made with, if any. A reel runs as long as its design, so
 * there's no length to set; a `videoDuration` sent is ignored.
 */
export interface ReelPostSettings {
  backgroundMusicId?: string | null;
  /** The older name of `backgroundMusicId`, still taken. */
  audioId?: string | null;
}

/** A scheduled post's reel settings as the API stored them: the design's own length, and the audio. */
export interface StoredReelPostSettings {
  videoDuration: number;
  audioId: string | null;
}

export interface ScheduledPostRequest {
  status: ScheduleStatus;
  scheduledAt: string;
  designId?: string | null;
  /** A v3 design (`postnitro v3`), instead of designId. On a v3 key, designId is taken as a v3 design's too. */
  v3DesignId?: string | null;
  postContent?: SchedulePostContent;
  selectedAccounts?: string[];
  instagramPostSettings?: InstagramPostSettings;
  tiktokPostSettings?: TiktokPostSettings;
  linkedinPostSettings?: LinkedinPostSettings;
  threadsPostSettings?: ThreadsPostSettings;
  facebookPostSettings?: FacebookPostSettings;
  pinterestPostSettings?: PinterestPostSettings;
  postSettings?: ReelPostSettings;
}

/**
 * One daily snapshot of a published post's lifetime totals on one account. A null metric
 * means the platform doesn't report it, never zero.
 */
export interface PostAnalyticsSnapshot {
  /** The UTC day the snapshot is for, YYYY-MM-DD. */
  date: string;
  /** ISO-8601 time it was collected. */
  collectedAt: string;
  metrics: Record<string, number | null>;
}

/** A post's analytics on one account, returned with `withAnalytics`. */
export interface AccountAnalytics {
  /** pending, tracking, paused, completed or failed; null once tracking has ended. */
  trackingStatus: string | null;
  /** The newest snapshot, or null when none has been collected yet. */
  latest: PostAnalyticsSnapshot | null;
}

export interface ScheduledPost {
  id: string;
  designId: string | null;
  labels: string[] | null;
  status: ScheduleStatus;
  scheduledFor: string;
  publishedAt: string | null;
  errorMessage: string | null;
  postSettings: StoredReelPostSettings | null;
  instagramPostSettings: InstagramPostSettings | null;
  linkedinPostSettings: LinkedinPostSettings | null;
  tiktokPostSettings: TiktokPostSettings | null;
  threadsPostSettings: ThreadsPostSettings | null;
  facebookPostSettings: FacebookPostSettings | null;
  pinterestPostSettings: PinterestPostSettings | null;
  postContents: Array<{ platform: string; text: string; hashtags: string[] }>;
  designDetails: {
    id: string;
    name: string;
    designType: string;
    source: string;
  } | null;
  socialAccounts: Array<{
    socialAccountId: string;
    liveLink: string | null;
    errorMessage: string | null;
    status: string;
    publishedAt: string | null;
    /** Only with `withAnalytics`: null when the account has nothing collected or tracked. */
    analytics?: AccountAnalytics | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// v3 designs (v3 keys only): the /v3 routes' answers, as the web app gives them
// ============================================================

/** A v3 design, as every v3 answer gives it. */
export interface V3Design {
  id: string;
  name: string;
  postType: "CAROUSEL" | "IMAGE" | "VIDEO";
  designType: string;
  size: { w: number; h: number };
  revision: number;
  source: string;
  templateId: string | null;
  brandId: string | null;
  thumbnailUrl: string | null;
  createdAt: string;
  updatedAt: string;
  editorUrl: string;
  version: 3;
}

export interface V3DesignList {
  designs: V3Design[];
  total: number;
  [key: string]: unknown;
}

/** A design made, from slides or by Nitro AI. */
export interface V3Made {
  design: V3Design;
  slides: Array<{ id: string; number: number; preset: string | null; purpose: string | null; issues: string[] }>;
  outline: string;
  embedPostId: string;
  /** The plan's AI tokens Nitro AI took to write it; absent when it wrote none. */
  aiTokens?: number;
  [key: string]: unknown;
}

/** A design read: its slides' HTML (`view=html`), its document (`view=json`), or both. */
export interface V3Read {
  design: V3Design;
  theme?: Record<string, string>;
  outline?: string;
  slides: Array<{ id: string; number: number; name: string | null; purpose: string | null; preset: string | null; html?: string }>;
  document?: unknown;
  bindings?: Record<string, string>;
  [key: string]: unknown;
}

/** One slide written: `slide` (its id or number) replaces it; `index` (from 0), or neither, adds one. */
export interface V3SlideWrite {
  slide?: string | number;
  index?: number;
  html: string;
}

/** An export's answer: a PDF's or PNG ZIP's link, or an MP4's progress and, once done, its link. */
export interface V3Export {
  format?: string;
  status?: string;
  url?: string;
  downloadId?: string;
  embedPostId?: string;
  progress?: number;
  estimatedMs?: number;
  error?: string;
  design?: V3Design;
  [key: string]: unknown;
}
