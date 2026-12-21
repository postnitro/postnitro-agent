import type {
  PostNitroApiResponse,
  GenerateRequest,
  ImportRequest,
  InitiateResponseData,
  PostStatusData,
  PostOutputData,
  TemplateItem,
  BrandItem,
  BrandInput,
  PresetItem,
  AudioItem,
  MotionTemplateItem,
  DesignContent,
  EditPostRequest,
  SocialAccountsData,
  SocialAccountDetailData,
  ScheduledPostRequest,
  ScheduledPost,
  ThemeInput,
  V3Template,
  UploadedMedia,
} from "./types.js";
import { deprecationLineDue } from "./config-store.js";

/** Each key's editor, as the Embed API says it on every answer (`PostNitro-Key-Version`). */
const keyVersions = new Map<string, 2 | 3>();
let deprecationSaid = false;

/** A v2 key's answer: v2's API deprecated, said once a day on stderr (stdout stays JSON). */
async function sayDeprecation(response: Response, body: unknown): Promise<void> {
  if (deprecationSaid || !response.headers.get("deprecation")) return;
  deprecationSaid = true;
  if (!(await deprecationLineDue())) return;
  const said = (body as { deprecation?: { message?: string; guide?: string } } | undefined)?.deprecation;
  const message = said?.message ?? "This API key makes designs in PostNitro's classic editor (v2), whose API is deprecated and stops on 1 March 2027. Make a new API key in PostNitro's Embed settings.";
  const guide = said?.guide ?? "https://postnitro.ai/docs/embed/api/v3-migration";
  process.stderr.write(`postnitro: ${message} ${guide} (POSTNITRO_NO_DEPRECATION=1 hides this)\n`);
}

// POSTNITRO_API_URL points the CLI at another Embed API, such as staging.
const BASE_URL = (process.env.POSTNITRO_API_URL || "https://embed-api.postnitro.ai").replace(/\/+$/, "");

export class PostNitroApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public responseBody?: string,
    /** What the caller can still act on, e.g. the design a failed video kept. */
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "PostNitroApiError";
  }
}

export class PostNitroClient {
  constructor(private apiKey: string) {}

  private async request<T>(
    path: string,
    options: { method: "GET" | "POST" | "PUT" | "DELETE"; body?: Record<string, unknown>; raw?: { bytes: Uint8Array; contentType: string } }
  ): Promise<T> {
    const url = `${BASE_URL}${path}`;
    const headers: Record<string, string> = { "embed-api-key": this.apiKey };

    if (options.raw) {
      headers["Content-Type"] = options.raw.contentType;
    } else if (options.body) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url, {
      method: options.method,
      headers,
      body: options.raw ? (options.raw.bytes as unknown as BodyInit) : options.body ? JSON.stringify(options.body) : undefined,
    });

    const responseText = await response.text();
    const version = response.headers.get("postnitro-key-version");
    if (version === "2" || version === "3") keyVersions.set(this.apiKey, version === "3" ? 3 : 2);
    let parsedBody: unknown;
    try {
      parsedBody = responseText ? JSON.parse(responseText) : undefined;
    } catch {
      parsedBody = undefined;
    }
    await sayDeprecation(response, parsedBody);

    if (!response.ok) {
      throw new PostNitroApiError(
        `PostNitro API error (${response.status}): ${responseText}`,
        response.status,
        responseText
      );
    }

    try {
      return JSON.parse(responseText) as T;
    } catch {
      throw new PostNitroApiError(
        `Failed to parse PostNitro API response: ${responseText}`,
        response.status,
        responseText
      );
    }
  }

  /**
   * The key's editor: 3 when it makes v3 designs (no template, brand or preset needed; themes, templates
   * and uploads through the API), 2 for the classic editor's. Asked of the API once, by its cheapest read.
   */
  async keyVersion(): Promise<2 | 3> {
    const known = keyVersions.get(this.apiKey);
    if (known) return known;
    try {
      const listed = await this.request<PostNitroApiResponse<{ templates: Array<{ version?: number }> }>>("/template?page=1&limit=1", { method: "GET" });
      // An Embed API from before the header: a v3 key's templates say `version: 3`.
      if (!keyVersions.has(this.apiKey) && listed.data?.templates?.some((t) => t?.version === 3)) keyVersions.set(this.apiKey, 3);
    } catch {
      // a failed answer still carried the header when the key was found
    }
    const version = keyVersions.get(this.apiKey) ?? 2;
    keyVersions.set(this.apiKey, version);
    return version;
  }

  // ============================================================
  // v3 templates and pictures (v3 keys only)
  // ============================================================

  createTemplate(input: { name: string; baseTemplateId?: string; postType?: string; theme?: ThemeInput }): Promise<PostNitroApiResponse<{ template: V3Template }>> {
    return this.request("/template", { method: "POST", body: input as Record<string, unknown> });
  }

  getTemplate(id: string): Promise<PostNitroApiResponse<{ template: V3Template }>> {
    return this.request(`/template/${encodeURIComponent(id)}`, { method: "GET" });
  }

  updateTemplate(id: string, change: { name?: string; theme?: ThemeInput | null }): Promise<PostNitroApiResponse<{ template: V3Template }>> {
    return this.request(`/template/${encodeURIComponent(id)}`, { method: "PUT", body: change as Record<string, unknown> });
  }

  duplicateTemplate(id: string, name?: string): Promise<PostNitroApiResponse<{ template: V3Template }>> {
    return this.request(`/template/${encodeURIComponent(id)}/duplicate`, { method: "POST", body: name ? { name } : {} });
  }

  deleteTemplate(id: string): Promise<PostNitroApiResponse<{ id: string }>> {
    return this.request(`/template/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  /** A picture kept in the workspace's media library, sent as its bytes. */
  uploadMedia(bytes: Uint8Array, contentType: string): Promise<PostNitroApiResponse<{ media: UploadedMedia }>> {
    return this.request("/media", { method: "POST", raw: { bytes, contentType } });
  }

  // ============================================================
  // Carousel creation
  // ============================================================

  initiateGenerate(request: GenerateRequest): Promise<PostNitroApiResponse<InitiateResponseData>> {
    return this.request("/post/initiate/generate", { method: "POST", body: request as unknown as Record<string, unknown> });
  }

  initiateImport(request: ImportRequest): Promise<PostNitroApiResponse<InitiateResponseData>> {
    return this.request("/post/initiate/import", { method: "POST", body: request as unknown as Record<string, unknown> });
  }

  // ============================================================
  // Reading and editing a post made through the API, by its embedPostId
  // ============================================================

  getPost(embedPostId: string): Promise<PostNitroApiResponse<{ design: DesignContent }>> {
    return this.request(`/post/${encodeURIComponent(embedPostId)}`, { method: "GET" });
  }

  initiateEdit(request: EditPostRequest): Promise<PostNitroApiResponse<InitiateResponseData & { designId: string }>> {
    return this.request("/post/edit", { method: "POST", body: request as unknown as Record<string, unknown> });
  }

  // ============================================================
  // Status & output
  // ============================================================

  getPostStatus(embedPostId: string): Promise<PostNitroApiResponse<PostStatusData>> {
    return this.request(`/post/status/${embedPostId}`, { method: "GET" });
  }

  getPostOutput(embedPostId: string): Promise<PostNitroApiResponse<PostOutputData>> {
    return this.request(`/post/output/${embedPostId}`, { method: "GET" });
  }

  // ============================================================
  // List endpoints
  // ============================================================

  listTemplates(page = 1, limit = 10): Promise<PostNitroApiResponse<{ templates: TemplateItem[] }>> {
    return this.request(`/template?page=${page}&limit=${limit}`, { method: "GET" });
  }

  listBrands(page = 1, limit = 10): Promise<PostNitroApiResponse<{ brands: BrandItem[] }>> {
    return this.request(`/brand?page=${page}&limit=${limit}`, { method: "GET" });
  }

  listAiPresets(page = 1, limit = 10): Promise<PostNitroApiResponse<{ presets: PresetItem[] }>> {
    return this.request(`/ai-preset?page=${page}&limit=${limit}`, { method: "GET" });
  }

  // ============================================================
  // Brands (create / read / update)
  // ============================================================

  createBrand(brand: BrandInput): Promise<PostNitroApiResponse<{ brand: BrandItem }>> {
    return this.request("/brand", { method: "POST", body: brand as unknown as Record<string, unknown> });
  }

  getBrand(brandId: string): Promise<PostNitroApiResponse<{ brand: BrandItem }>> {
    return this.request(`/brand/${brandId}`, { method: "GET" });
  }

  updateBrand(brandId: string, brand: BrandInput): Promise<PostNitroApiResponse<{ brand: BrandItem }>> {
    return this.request(`/brand/${brandId}`, { method: "PUT", body: brand as unknown as Record<string, unknown> });
  }

  // ============================================================
  // Audio
  // ============================================================

  listAudios(page = 1, limit = 10): Promise<PostNitroApiResponse<{ audios: AudioItem[] }>> {
    return this.request(`/audio?page=${page}&limit=${limit}`, { method: "GET" });
  }

  deleteAudio(audioId: string): Promise<PostNitroApiResponse<unknown>> {
    return this.request(`/audio/${audioId}`, { method: "DELETE" });
  }

  // ============================================================
  // Motion styles and sequences (listed here; saved in the app or through the API)
  // ============================================================

  listMotionStyles(): Promise<PostNitroApiResponse<{ styles: MotionTemplateItem[] }>> {
    return this.request("/motion-style", { method: "GET" });
  }

  listMotionSequences(): Promise<PostNitroApiResponse<{ sequences: MotionTemplateItem[] }>> {
    return this.request("/motion-sequence", { method: "GET" });
  }

  // ============================================================
  // Social accounts
  // ============================================================

  listSocialAccounts(): Promise<PostNitroApiResponse<SocialAccountsData>> {
    return this.request("/social-account", { method: "GET" });
  }

  getSocialAccount(socialAccountId: string): Promise<PostNitroApiResponse<SocialAccountDetailData>> {
    return this.request(`/social-account/${socialAccountId}`, { method: "GET" });
  }

  disconnectSocialAccount(socialAccountId: string): Promise<PostNitroApiResponse<unknown>> {
    return this.request(`/social-account/${socialAccountId}`, { method: "DELETE" });
  }

  // ============================================================
  // Scheduling
  // ============================================================

  /**
   * `socialAccountIds` filters the posts, not the accounts inside them: a post is
   * returned when it targets at least one of the ids, and it still reports every
   * account it targets. The API takes them comma-separated; omitted means no filter.
   *
   * `withAnalytics` adds each account's latest analytics as `analytics`.
   */
  listScheduledPosts(
    fromDate: string,
    toDate: string,
    socialAccountIds?: string[],
    withAnalytics?: boolean
  ): Promise<PostNitroApiResponse<ScheduledPost[]>> {
    const query = new URLSearchParams({ fromDate, toDate });
    if (socialAccountIds && socialAccountIds.length > 0) {
      query.set("socialAccountIds", socialAccountIds.join(","));
    }
    if (withAnalytics) {
      query.set("withAnalytics", "true");
    }
    return this.request(`/schedule?${query.toString()}`, { method: "GET" });
  }

  createScheduledPost(request: ScheduledPostRequest): Promise<PostNitroApiResponse<ScheduledPost>> {
    return this.request("/schedule", { method: "POST", body: request as unknown as Record<string, unknown> });
  }

  /** `withAnalytics` adds each account's latest analytics as `analytics`. */
  getScheduledPost(scheduledPostId: string, withAnalytics?: boolean): Promise<PostNitroApiResponse<ScheduledPost>> {
    const query = withAnalytics ? "?withAnalytics=true" : "";
    return this.request(`/schedule/${scheduledPostId}${query}`, { method: "GET" });
  }

  updateScheduledPost(scheduledPostId: string, request: ScheduledPostRequest): Promise<PostNitroApiResponse<ScheduledPost>> {
    return this.request(`/schedule/${scheduledPostId}`, { method: "PUT", body: request as unknown as Record<string, unknown> });
  }

  deleteScheduledPost(scheduledPostId: string): Promise<PostNitroApiResponse<{ message: string }>> {
    return this.request(`/schedule/${scheduledPostId}`, { method: "DELETE" });
  }

  // ============================================================
  // Polling helper
  // ============================================================

  /**
   * The design a failed post kept, if it made one before failing: a video too long
   * to render as an MP4 is still a design, to shorten in the editor. The output
   * endpoint answers a failed post with a 400 that names it.
   */
  private async keptDesign(embedPostId: string): Promise<Record<string, unknown>> {
    try {
      await this.getPostOutput(embedPostId);
    } catch (error) {
      if (error instanceof PostNitroApiError && error.responseBody) {
        try {
          const data = JSON.parse(error.responseBody)?.data;
          if (data?.designId) {
            return {
              designId: data.designId,
              editorUrl: data.editorUrl ?? null,
              ...(typeof data.duration === "number" ? { duration: data.duration } : {}),
            };
          }
        } catch {
          // Not JSON: nothing kept to report.
        }
      }
    }
    return {};
  }

  async pollUntilComplete(
    embedPostId: string,
    options: { maxAttempts?: number; intervalMs?: number } = {}
  ): Promise<PostNitroApiResponse<PostStatusData>> {
    const maxAttempts = options.maxAttempts ?? 60;
    const intervalMs = options.intervalMs ?? 3000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const statusResponse = await this.getPostStatus(embedPostId);
      const status = statusResponse.data.embedPost.status;

      if (status === "COMPLETED") return statusResponse;

      if (status === "FAILED") {
        const lastLog = statusResponse.data.logs[statusResponse.data.logs.length - 1];
        throw new PostNitroApiError(`Post generation failed: ${lastLog?.message ?? "Unknown error"}`, 500, undefined, {
          embedPostId,
          ...(await this.keptDesign(embedPostId)),
        });
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }

    throw new PostNitroApiError(
      `Post generation timed out after ${(maxAttempts * intervalMs) / 1000}s. ` +
        `Use "postnitro <carousel|image|video> status ${embedPostId}" — whichever matches the post — to check later.`,
      408
    );
  }
}

/** Extracts the design ID a completed carousel's output must be scheduled with (NOT the generation embedPostId). */
export function extractDesignId(output: PostOutputData): string | undefined {
  if (output.result.designId) return output.result.designId;
  const url = Array.isArray(output.result.data) ? output.result.data[0] : output.result.data;
  if (typeof url === "string") {
    const match = url.match(/\/embed-api\/[^/]+\/([^/]+)\/[^/]+$/);
    if (match) return match[1];
  }
  return undefined;
}
