import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { createPhotoService } from "../server.mjs";

const token = "test-upload-token-with-at-least-32-characters";
const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lZkAAAAASUVORK5CYII=", "base64");

test("public service accepts only authenticated images and serves opaque links", async () => {
  const storageDir = await fs.mkdtemp(path.join(os.tmpdir(), "photo-service-test-"));
  const server = createPhotoService({ publicOrigin: "https://photos.example.test", uploadToken: token, storageDir });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    const base = `http://127.0.0.1:${address.port}`;
    assert.equal((await fetch(`${base}/healthz`)).status, 200);
    assert.equal((await fetch(`${base}/api/photos`, { method: "POST", body: image, headers: { "Content-Type": "image/png" } })).status, 401);
    assert.equal((await fetch(`${base}/api/photos`, { method: "POST", body: image, headers: { Authorization: `Bearer ${token}`, "Content-Type": "text/plain" } })).status, 415);
    assert.equal((await fetch(`${base}/api/photos`, { method: "POST", body: "not an image", headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/png" } })).status, 400);

    const uploaded = await fetch(`${base}/api/photos`, { method: "POST", body: image, headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/png" } });
    assert.equal(uploaded.status, 201);
    const { shareUrl } = await uploaded.json();
    assert.match(shareUrl, /^https:\/\/photos\.example\.test\/cocacolanatal-[0-9a-f-]{36}\.png$/);
    const photoPath = new URL(shareUrl).pathname;

    const page = await fetch(base + photoPath);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /Baixar foto/);
    assert.match(html, /Salvar na galeria/);
    const nonce = html.match(/<script nonce="([^"]+)">/)?.[1];
    assert.ok(nonce);
    assert.match(page.headers.get("content-security-policy") ?? "", new RegExp(`script-src 'nonce-${nonce}'`));
    assert.equal(page.headers.get("referrer-policy"), "no-referrer");
    const display = await fetch(base + photoPath + "/image");
    assert.equal(display.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await display.arrayBuffer()), image);
    const download = await fetch(base + photoPath + "/download");
    assert.match(download.headers.get("content-disposition"), /attachment/);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), image);
    assert.equal((await fetch(base + "/api/photos", { method: "GET" })).status, 405);
    assert.equal((await fetch(base + "/cocacolanatal-not-a-photo.png")).status, 404);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    if (!storageDir.startsWith(path.resolve(os.tmpdir()) + path.sep)) throw new Error("Unexpected test directory.");
    await fs.rm(storageDir, { recursive: true, force: true });
  }
});

test("mobile page shares the image file after preloading it", async () => {
  const storageDir = await fs.mkdtemp(path.join(os.tmpdir(), "photo-service-test-"));
  const server = createPhotoService({ publicOrigin: "https://photos.example.test", uploadToken: token, storageDir });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const upload = await fetch(`${base}/api/photos`, { method: "POST", body: image, headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/png" } });
    const photoPath = new URL((await upload.json()).shareUrl).pathname;
    const html = await (await fetch(base + photoPath)).text();
    const script = html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)?.[1];
    assert.ok(script);

    let click;
    let shared;
    const button = { hidden: true, addEventListener: (event, handler) => { if (event === "click") click = handler; } };
    const status = { textContent: "" };
    class PhotoFile { constructor(parts, name, options) { this.parts = parts; this.name = name; this.type = options.type; } }
    vm.runInNewContext(script, {
      document: { getElementById: (id) => id === "share-photo" ? button : status },
      navigator: { canShare: ({ files }) => files[0].type === "image/png", share: (data) => { shared = data; return Promise.resolve(); } },
      fetch: async (url) => { assert.equal(url, `${photoPath}/image`); return { ok: true, blob: async () => image }; },
      File: PhotoFile,
    });
    await new Promise(setImmediate);
    assert.equal(button.hidden, false);
    assert.equal(typeof click, "function");
    click();
    assert.equal(shared.files[0].name, "natal-no-globo.png");
    assert.equal(shared.files[0].type, "image/png");
    assert.deepEqual(shared.files[0].parts[0], image);

    const unsupportedButton = { hidden: true, addEventListener: () => assert.fail("Share handler should not be installed") };
    const unsupportedHelp = { textContent: "" };
    vm.runInNewContext(script, {
      document: { getElementById: (id) => id === "share-photo" ? unsupportedButton : unsupportedHelp },
      navigator: {},
    });
    assert.equal(unsupportedButton.hidden, true);
    assert.match(unsupportedHelp.textContent, /Baixar foto/);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await fs.rm(storageDir, { recursive: true, force: true });
  }
});

test("service requires HTTPS public origin, strong token and absolute storage path", () => {
  assert.throws(() => createPhotoService({ publicOrigin: "http://photos.example.test", uploadToken: token, storageDir: "C:/photos" }), /HTTPS origin/);
  assert.throws(() => createPhotoService({ publicOrigin: "https://photos.example.test", uploadToken: "short", storageDir: "C:/photos" }), /32 characters/);
  assert.throws(() => createPhotoService({ publicOrigin: "https://photos.example.test", uploadToken: token, storageDir: "photos" }), /absolute path/);
});
