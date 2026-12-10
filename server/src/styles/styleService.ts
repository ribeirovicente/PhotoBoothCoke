import {
  BASE_IDENTITY_PROMPT,
  DRAG_QUEEN_WOMAN_PROMPT,
  FACE_LOCK_PROMPT,
  GROUP_CONSISTENCY_PROMPT,
  OUTPUT_REQUIREMENTS,
  SNOW_GLOBE_PRESERVATION_PROMPT,
} from "./prompts.js";
import { STYLE_CATALOG, type StyleDefinition } from "./catalog.js";

export interface PublicStyle {
  id: string;
  displayName: string;
  shortDescription: string;
  thumbnail?: string;
  enabled: boolean;
}

function toPublicStyle(style: StyleDefinition): PublicStyle {
  return {
    id: style.id,
    displayName: style.displayName,
    shortDescription: style.shortDescription,
    ...(style.thumbnail ? { thumbnail: style.thumbnail } : {}),
    enabled: style.enabled,
  };
}

export class StyleService {
  getStyles(): PublicStyle[] {
    return STYLE_CATALOG.filter((style) => style.enabled).map(toPublicStyle);
  }

  getStyleById(id: string): StyleDefinition | undefined {
    return STYLE_CATALOG.find((style) => style.id === id && style.enabled);
  }

  buildPrompt(style: StyleDefinition, variation: string): string {
    const parts = [
      BASE_IDENTITY_PROMPT,
      style.prompt,
      GROUP_CONSISTENCY_PROMPT,
      variation,
      OUTPUT_REQUIREMENTS,
      FACE_LOCK_PROMPT,
    ];
    if (style.id === "drag-queen") {
      parts.push(DRAG_QUEEN_WOMAN_PROMPT);
    }
    if (style.id === "snow-globe") {
      parts.push(SNOW_GLOBE_PRESERVATION_PROMPT);
      return parts.join("\n\n")
        .replace("Change clothing, accessories, environment and lighting. Leave the face, hair and body alone.", "Preserve original clothing, faces, hair and body. Change only the environment and lighting.")
        .replace("No text.\nNo logos.\nNo watermarks.", "Preserve the existing Coca-Cola lettering on the reference plaque. No other text, logos or watermarks.")
        .replace("Do not add typography.", "Do not add typography outside the existing Coca-Cola plaque.")
        .replace("Do not add branding.", "Preserve the existing Coca-Cola branding on the plaque exactly.")
        .replace("Treat the source face as fixed. Edit the clothes and the place around it.", "Treat the source face and clothing as fixed. Edit the place around them.")
        + "\n\nThe final red plaque must retain the white Coca-Cola script exactly as shown in Image 2; do not leave the plaque blank.";
    }
    return parts.join("\n\n");
  }
}

export const styleService = new StyleService();
