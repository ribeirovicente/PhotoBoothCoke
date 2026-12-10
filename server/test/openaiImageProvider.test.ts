import test from "node:test";
import assert from "node:assert/strict";
import { AppError, ErrorCode } from "../src/errors.js";
import { OpenAIImageProvider } from "../src/providers/openaiImageProvider.js";
import type { SourceImage } from "../src/providers/types.js";

const png = Buffer.from("89504e470d0a1a0a", "hex");
const guest: SourceImage = { bytes: png, mimeType: "image/png" };
const scene: SourceImage = { bytes: Buffer.from("RIFF0000WEBP"), mimeType: "image/webp" };
const options = {
  model: "gpt-image-2.6-sunburst",
  aspectRatio: "9:16",
  imageSize: "1K",
  timeoutMs: 10_000,
  referenceImage: scene,
};

test("OpenAI image edit sends guest and approved scene at 9:16", async () => {
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async (input, init) => {
    called = true;
    assert.equal(input, "https://api.openai.com/v1/images/edits");
    assert.equal(init?.method, "POST");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer test-key");
    assert.ok(init?.body instanceof FormData);
    const form = init.body;
    assert.equal(form.get("model"), options.model);
    assert.equal(form.get("size"), "864x1536");
    assert.equal(form.get("output_format"), "png");
    assert.equal(form.get("n"), "1");
    const images = form.getAll("image[]");
    assert.equal(images.length, 2);
    assert.ok(images[0] instanceof File);
    assert.ok(images[1] instanceof File);
    assert.equal(images[0].name, "guest.png");
    assert.equal(images[0].type, "image/png");
    assert.equal(images[1].name, "scene.webp");
    assert.equal(images[1].type, "image/webp");
    assert.match(String(form.get("prompt")), /Image 1 is the guest photograph/);
    assert.match(String(form.get("prompt")), /existing plaque branding/);
    return new Response(JSON.stringify({ data: [{ b64_json: png.toString("base64") }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const result = await new OpenAIImageProvider("test-key", "864x1536")
      .generateImage(guest, "Keep both people recognizable.", options);
    assert.ok(called);
    assert.equal(result.mimeType, "image/png");
    assert.deepEqual(result.bytes, png);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("OpenAI provider requires a server-side API key", async () => {
  await assert.rejects(
    new OpenAIImageProvider("", "864x1536").generateImage(guest, "Edit photo", options),
    (error: unknown) => error instanceof AppError && error.code === ErrorCode.InvalidApiKey,
  );
});
