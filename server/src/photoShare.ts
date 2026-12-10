import express from "express";
import os from "node:os";
import { config } from "./config.js";
import { findGeneratedImage, type SavedGeneratedImage } from "./services/outputStore.js";

const PRIVATE_IPV4 = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** A separate, read-only listener exposes only finished photos to visitors' phones. */
export function createPhotoShareApp(findPhoto: typeof findGeneratedImage = findGeneratedImage) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    next();
  });

  app.get("/photo/:day/:id", async (req, res) => {
    const photo = await findPhoto(req.params.day, req.params.id);
    if (!photo) return void res.status(404).send("Foto não encontrada.");
    const basePath = `/photo/${req.params.day}/${req.params.id}`;
    res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
    res.type("html").send(`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sua foto de Natal</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#071d2a;color:#fff;font-family:system-ui,sans-serif;text-align:center}main{width:min(92vw,480px);padding:24px 0}h1{font-size:1.5rem}img{display:block;max-width:100%;max-height:75vh;margin:20px auto;border-radius:12px}a{display:block;padding:16px;border-radius:999px;background:#cf102d;color:#fff;font-weight:700;text-decoration:none}</style>
</head><body><main><h1>Sua lembrança de Natal</h1><img src="${basePath}/image" alt="Sua foto no globo de neve"><a href="${basePath}/download">Baixar foto</a></main></body></html>`);
  });

  app.get("/photo/:day/:id/image", async (req, res) => {
    const photo = await findPhoto(req.params.day, req.params.id);
    if (!photo) return void res.status(404).send("Foto não encontrada.");
    res.type(photo.mimeType).sendFile(photo.filePath);
  });

  app.get("/photo/:day/:id/download", async (req, res) => {
    const photo = await findPhoto(req.params.day, req.params.id);
    if (!photo) return void res.status(404).send("Foto não encontrada.");
    const extension = photo.mimeType === "image/jpeg" ? "jpg" : photo.mimeType === "image/webp" ? "webp" : "png";
    res.download(photo.filePath, `natal-no-globo.${extension}`);
  });
  return app;
}

export function photoShareUrl(photo: SavedGeneratedImage): string | null {
  const base = photoShareBaseUrl();
  return base ? `${base}/photo/${photo.day}/${photo.id}` : null;
}

export function photoShareBaseUrl(): string | null {
  if (config.photoSharePublicUrl) {
    const url = new URL(config.photoSharePublicUrl);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
      throw new Error("PHOTO_SHARE_PUBLIC_URL must be an HTTP(S) origin without a path, query or credentials.");
    }
    return url.origin;
  }
  const interfaces = Object.entries(os.networkInterfaces())
    .sort(([left], [right]) => Number(/wi-?fi|ethernet/i.test(right)) - Number(/wi-?fi|ethernet/i.test(left)));
  for (const [, addresses] of interfaces) {
    const address = addresses?.find((candidate) => candidate.family === "IPv4" && !candidate.internal && PRIVATE_IPV4.test(candidate.address));
    if (address) return `http://${address.address}:${config.photoSharePort}`;
  }
  return null;
}
