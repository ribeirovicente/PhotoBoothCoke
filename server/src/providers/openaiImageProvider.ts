import { AppError, ErrorCode } from "../errors.js";
import type { GeneratedImage, GenerationOptions, ImageGenerationProvider, SourceImage } from "./types.js";

const EDIT_URL = "https://api.openai.com/v1/images/edits";

/** Edits the guest photo with an optional fixed scene reference. The key stays on the server. */
export class OpenAIImageProvider implements ImageGenerationProvider {
  readonly name = "openai";

  constructor(
    private readonly apiKey: string,
    private readonly outputSize: string,
  ) {}

  async generateImage(
    sourceImage: SourceImage,
    prompt: string,
    options: GenerationOptions,
  ): Promise<GeneratedImage> {
    if (!this.apiKey) {
      throw new AppError(500, ErrorCode.InvalidApiKey, "OPENAI_API_KEY is not configured.");
    }

    const form = new FormData();
    form.append("model", options.model);
    form.append("prompt", options.referenceImage
      ? `${prompt}\n\nImage 1 is the guest photograph. Image 2 is the approved fixed scene reference. Preserve the scene, globe, red base and existing plaque branding as closely as possible. Do not add other text or logos.`
      : prompt);
    form.append("size", this.outputSize);
    form.append("quality", "high");
    form.append("output_format", "png");
    form.append("n", "1");
    appendImage(form, sourceImage, "guest");
    if (options.referenceImage) {
      appendImage(form, options.referenceImage, "scene");
    }

    let response: Response;
    try {
      response = await fetch(EDIT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}` },
        body: form,
        signal: AbortSignal.timeout(options.timeoutMs),
      });
    } catch (error) {
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
        throw new AppError(504, ErrorCode.Timeout, "OpenAI image edit timed out.");
      }
      throw new AppError(503, ErrorCode.ProviderUnavailable, "Could not reach the OpenAI image API.");
    }

    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw responseError(response.status, payload);
    }
    const encoded = readImageBase64(payload);
    if (!encoded) {
      throw new AppError(502, ErrorCode.NoImage, "OpenAI completed without an image.");
    }
    const bytes = Buffer.from(encoded, "base64");
    if (bytes.length < 8 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
      throw new AppError(502, ErrorCode.MalformedResponse, "OpenAI returned an invalid PNG image.");
    }
    return { bytes, mimeType: "image/png" };
  }
}

function appendImage(form: FormData, image: SourceImage, name: string): void {
  const extension = image.mimeType === "image/jpeg" ? "jpg" : image.mimeType === "image/webp" ? "webp" : "png";
  form.append("image[]", new Blob([new Uint8Array(image.bytes)], { type: image.mimeType }), `${name}.${extension}`);
}

function readImageBase64(payload: unknown): string | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.data) || !isRecord(payload.data[0])) {
    return undefined;
  }
  const value = payload.data[0].b64_json;
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function responseError(status: number, payload: unknown): AppError {
  const error = isRecord(payload) && isRecord(payload.error) ? payload.error : null;
  const code = typeof error?.code === "string" ? error.code : "";
  const message = typeof error?.message === "string" ? error.message : `OpenAI image API returned ${status}.`;
  const detail = `OpenAI image API returned ${status}: ${code || message}`.slice(0, 500);
  if (status === 401 || status === 403) return new AppError(401, ErrorCode.InvalidApiKey, detail);
  if (code === "insufficient_quota") return new AppError(402, ErrorCode.PlanRequired, detail);
  if (status === 429) return new AppError(429, ErrorCode.RateLimit, detail);
  if (status === 408 || status === 504) return new AppError(504, ErrorCode.Timeout, detail);
  if (code === "model_not_found" || code === "invalid_model") return new AppError(400, ErrorCode.UnsupportedModel, detail);
  return new AppError(502, ErrorCode.ProviderUnavailable, detail);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
