import { createServer } from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const PHOTO_PATH = /^\/cocacolanatal-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|jpg|webp)(?:\/(image|download))?$/;
const EXTENSIONS = new Map([["image/png", "png"], ["image/jpeg", "jpg"], ["image/webp", "webp"]]);
const MIME_TYPES = new Map([...EXTENSIONS].map(([mime, extension]) => [extension, mime]));

function validOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("PUBLIC_ORIGIN must be an HTTPS origin without a path, query or credentials.");
  }
  return url.origin;
}

function send(res, status, body, contentType = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": contentType });
  res.end(body);
}

function authorized(header, token) {
  if (typeof header !== "string" || !header.startsWith("Bearer ")) return false;
  const provided = Buffer.from(header.slice(7));
  const expected = Buffer.from(token);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

function validImage(bytes, mimeType) {
  if (mimeType === "image/png") return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
  if (mimeType === "image/jpeg") return bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9;
  if (mimeType === "image/webp") return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return false;
}

async function readBody(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > MAX_PHOTO_BYTES) {
      const error = new Error("Photo exceeds the upload limit.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function page(photoPath, extension, nonce) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sua foto de Natal</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#071d2a;color:white;font-family:system-ui,sans-serif;text-align:center}main{width:min(92vw,480px);padding:24px 0}h1{font-size:1.5rem}img{display:block;max-width:100%;max-height:75vh;margin:20px auto;border-radius:12px}a,button{display:block;box-sizing:border-box;width:100%;padding:16px;border:0;border-radius:999px;background:#cf102d;color:white;font:700 1rem system-ui,sans-serif;text-decoration:none;cursor:pointer}button[hidden]{display:none}a{margin-top:12px}p{font-size:.9rem}</style></head><body><main><h1>Sua lembrança de Natal</h1><img src="${photoPath}/image" alt="Sua foto no globo de neve"><button id="share-photo" type="button" hidden>Salvar na galeria</button><p id="share-help" aria-live="polite">No iPhone, escolha “Salvar Imagem” após tocar no botão.</p><a href="${photoPath}/download">Baixar foto</a></main><script nonce="${nonce}">
const button = document.getElementById("share-photo");
const help = document.getElementById("share-help");
if (navigator.share && navigator.canShare) {
  fetch("${photoPath}/image").then(response => {
    if (!response.ok) throw new Error("Photo unavailable");
    return response.blob();
  }).then(blob => {
    const file = new File([blob], "natal-no-globo.${extension}", { type: "${MIME_TYPES.get(extension)}" });
    if (!navigator.canShare({ files: [file] })) {
      help.textContent = "Use Baixar foto para salvar a imagem.";
      return;
    }
    button.hidden = false;
    button.addEventListener("click", () => {
      navigator.share({ files: [file], title: "Sua foto de Natal" }).catch(error => {
        if (error.name !== "AbortError") help.textContent = "Não foi possível compartilhar. Use Baixar foto.";
      });
    });
  }).catch(() => { help.textContent = "Use Baixar foto para salvar a imagem."; });
} else {
  help.textContent = "Use Baixar foto para salvar a imagem.";
}
</script></body></html>`;
}

export function createPhotoService({ publicOrigin, uploadToken, storageDir }) {
  const origin = validOrigin(publicOrigin);
  if (typeof uploadToken !== "string" || uploadToken.length < 32) throw new Error("UPLOAD_TOKEN must contain at least 32 characters.");
  if (typeof storageDir !== "string" || !path.isAbsolute(storageDir)) throw new Error("PHOTO_STORAGE_DIR must be an absolute path.");

  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    try {
      const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
      if (req.method === "GET" && pathname === "/healthz") return send(res, 200, "ok");

      if (pathname === "/api/photos") {
        if (req.method !== "POST") return send(res, 405, "Método não permitido.");
        if (!authorized(req.headers.authorization, uploadToken)) return send(res, 401, "Não autorizado.");
        const mimeType = req.headers["content-type"]?.split(";", 1)[0]?.trim();
        const extension = EXTENSIONS.get(mimeType);
        if (!extension) return send(res, 415, "Formato de imagem não suportado.");
        const bytes = await readBody(req);
        if (!validImage(bytes, mimeType)) return send(res, 400, "Arquivo de imagem inválido.");
        const id = randomUUID();
        const day = new Date().toISOString().slice(0, 10);
        const directory = path.join(storageDir, day);
        await fs.mkdir(directory, { recursive: true });
        await fs.writeFile(path.join(directory, `${id}.${extension}`), bytes, { flag: "wx", mode: 0o600 });
        res.setHeader("Content-Security-Policy", "default-src 'none'");
        return send(res, 201, JSON.stringify({ shareUrl: `${origin}/cocacolanatal-${id}.${extension}` }), "application/json; charset=utf-8");
      }

      if (req.method !== "GET") return send(res, 404, "Não encontrado.");
      const match = PHOTO_PATH.exec(pathname);
      if (!match) return send(res, 404, "Foto não encontrada.");
      const [, id, extension, action] = match;
      // The date is encoded by the storage search below; the public URL intentionally omits it.
      const candidates = await fs.readdir(storageDir).catch(() => []);
      let filePath = null;
      for (const candidateDay of candidates) {
        const candidatePath = path.join(storageDir, candidateDay, `${id}.${extension}`);
        try { await fs.access(candidatePath); filePath = candidatePath; break; } catch { /* continue */ }
      }
      if (!filePath) return send(res, 404, "Foto não encontrada.");
      let bytes;
      try {
        bytes = await fs.readFile(filePath);
      } catch (error) {
        if (error?.code === "ENOENT") return send(res, 404, "Foto não encontrada.");
        throw error;
      }
      if (!action) {
        const nonce = randomUUID();
        res.setHeader("Content-Security-Policy", `default-src 'none'; img-src 'self'; connect-src 'self'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`);
        return send(res, 200, page(pathname, extension, nonce), "text/html; charset=utf-8");
      }
      if (action === "download") res.setHeader("Content-Disposition", `attachment; filename="natal-no-globo.${extension}"`);
      return send(res, 200, bytes, MIME_TYPES.get(extension));
    } catch (error) {
      console.error("[photo-service]", error instanceof Error ? error.message : "Unknown error");
      return send(res, error?.status ?? 500, error?.status === 413 ? "Foto muito grande." : "Serviço temporariamente indisponível.");
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const server = createPhotoService({
    publicOrigin: process.env.PUBLIC_ORIGIN,
    uploadToken: process.env.UPLOAD_TOKEN,
    storageDir: process.env.PHOTO_STORAGE_DIR,
  });
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be a valid TCP port.");
  server.listen(port, "0.0.0.0", () => console.info(`Photo service listening on port ${port}`));
}
