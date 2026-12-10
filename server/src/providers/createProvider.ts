import { config } from "../config.js";
import { GeminiImageProvider } from "./geminiImageProvider.js";
import { OpenAIImageProvider } from "./openaiImageProvider.js";
import type { ImageGenerationProvider } from "./types.js";

export function createImageProvider(): ImageGenerationProvider {
  switch (config.imageProvider) {
    case "gemini":
      return new GeminiImageProvider(config.geminiApiKey);
    case "openai":
      return new OpenAIImageProvider(config.openaiApiKey, config.openaiImageSize);
    default: {
      const _never: never = config.imageProvider;
      return _never;
    }
  }
}
