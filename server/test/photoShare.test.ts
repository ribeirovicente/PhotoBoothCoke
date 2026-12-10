import assert from "node:assert/strict";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createPhotoShareApp } from "../src/photoShare.js";
import { findGeneratedImage } from "../src/services/outputStore.js";

test("photo lookup rejects path traversal and malformed tokens", async () => {
  assert.equal(await findGeneratedImage("../../server", "anything"), null);
  assert.equal(await findGeneratedImage("2026-12-10", "../settings.json"), null);
});

test("visitor can open and download the final photo without accessing the kiosk API", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "photobooth-share-"));
  const filePath = path.join(directory, "photo.png");
  const bytes = Buffer.from("89504e470d0a1a0a00000000", "hex");
  await fs.writeFile(filePath, bytes);
  const day = "2026-12-10";
  const id = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const app = createPhotoShareApp(async (requestedDay, requestedId) =>
    requestedDay === day && requestedId === id ? { filePath, mimeType: "image/png" } : null);
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}`;
    const photoPath = `/photo/${day}/${id}`;

    const page = await fetch(base + photoPath);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Baixar foto/);
    assert.equal(page.headers.get("referrer-policy"), "no-referrer");

    const image = await fetch(base + photoPath + "/image");
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await image.arrayBuffer()), bytes);

    const download = await fetch(base + photoPath + "/download");
    assert.equal(download.status, 200);
    assert.match(download.headers.get("content-disposition") ?? "", /attachment; filename="natal-no-globo.png"/);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes);

    assert.equal((await fetch(base + "/api/meta")).status, 404);
    assert.equal((await fetch(base + `/photo/${day}/not-a-photo`)).status, 404);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    if (!directory.startsWith(path.resolve(os.tmpdir()) + path.sep)) throw new Error("Test directory is outside the temporary folder.");
    await fs.rm(directory, { recursive: true, force: true });
  }
});
