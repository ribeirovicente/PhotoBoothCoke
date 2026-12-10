import { createApp } from "./app.js";
import { config } from "./config.js";
import { createPhotoShareApp, photoShareBaseUrl } from "./photoShare.js";

const app = createApp();
const server = app.listen(config.port, "127.0.0.1", () => {
  console.info("");
  console.info("AI Photobooth server");
  console.info(`  Local:          http://127.0.0.1:${config.port}`);
  console.info(`  Provider:       ${config.imageProvider}`);
  console.info(`  Model:          ${config.generationModel}`);
  console.info(`  Print:          ${config.aspectRatio}   preview ${config.imageProvider === "openai" ? config.openaiImageSize : config.previewImageSize}, final ${config.imageSize}`);
  console.info(`  API key:        ${(config.imageProvider === "openai" ? config.openaiApiKey : config.geminiApiKey) ? "configured" : "missing"}`);
  console.info(`  Save outputs:   ${config.saveOutputImages}`);
  console.info(`  Save sources:   ${config.saveSourceImages}`);
  console.info("");
});

server.requestTimeout = config.timeoutMs + 15_000;
server.headersTimeout = config.timeoutMs + 20_000;

if (!config.photoShareRemoteUrl) {
  createPhotoShareApp().listen(config.photoSharePort, "0.0.0.0", () => {
    console.info(`  Photo sharing: ${photoShareBaseUrl() ?? "no local network address detected"}`);
  });
} else {
  console.info(`  Photo sharing: remote upload to ${config.photoShareRemoteUrl}`);
}
