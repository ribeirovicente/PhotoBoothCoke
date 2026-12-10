export interface SourceImage {
  bytes: Buffer;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
}

export interface GenerationOptions {
  model: string;
  aspectRatio: string;
  imageSize: string;
  timeoutMs: number;
  referenceImage?: SourceImage;
}

export interface GeneratedImage {
  bytes: Buffer;
  mimeType: string;
}

/**
 * Provider boundary for portrait transformation.
 * Providers share the same generation route and booth UI.
 */
export interface ImageGenerationProvider {
  readonly name: string;
  generateImage(
    sourceImage: SourceImage,
    prompt: string,
    options: GenerationOptions,
  ): Promise<GeneratedImage>;
}
