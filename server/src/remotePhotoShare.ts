import { config } from "./config.js";

export async function uploadRemotePhoto(bytes: Buffer, mimeType: string): Promise<string> {
  const origin = new URL(config.photoShareRemoteUrl);
  if (origin.protocol !== "https:" || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/") {
    throw new Error("PHOTO_SHARE_REMOTE_URL must be an HTTPS origin without a path, query or credentials.");
  }
  if (!config.photoShareUploadToken) throw new Error("PHOTO_SHARE_UPLOAD_TOKEN is required for remote photo sharing.");
  if (!["image/png", "image/jpeg", "image/webp"].includes(mimeType)) throw new Error("Unsupported image type for photo sharing.");
  const response = await fetch(new URL("/api/photos", origin), {
    method: "POST",
    headers: { Authorization: `Bearer ${config.photoShareUploadToken}`, "Content-Type": mimeType },
    body: new Uint8Array(bytes),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Remote photo upload failed with HTTP ${response.status}.`);
  const payload = await response.json() as { shareUrl?: unknown };
  if (typeof payload.shareUrl !== "string") throw new Error("Remote photo service returned no share URL.");
  const shareUrl = new URL(payload.shareUrl);
  if (shareUrl.protocol !== "https:" || shareUrl.origin !== origin.origin || !/^\/cocacolanatal-[0-9a-f-]{36}\.(png|jpg|webp)$/.test(shareUrl.pathname)) {
    throw new Error("Remote photo service returned an invalid share URL.");
  }
  return shareUrl.href;
}
