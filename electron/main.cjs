const { app, BrowserWindow, session } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const PORT = 3001;
let serverProcess;

function appRoot() {
  return app.isPackaged ? path.join(process.resourcesPath, "app.asar.unpacked") : path.resolve(__dirname, "..");
}

function serverRoot() {
  return path.join(appRoot(), "server");
}

function startServer() {
  const root = appRoot();
  const entry = path.join(root, "server", "dist", "index.js");
  const configFile = app.isPackaged ? path.join(app.getPath("userData"), "server.env") : path.join(root, "server", ".env");
  if (app.isPackaged && !fs.existsSync(configFile)) {
    const example = path.join(process.resourcesPath, "server", ".env.example");
    fs.mkdirSync(path.dirname(configFile), { recursive: true });
    if (fs.existsSync(example)) fs.copyFileSync(example, configFile);
  }
  serverProcess = spawn(process.execPath, [entry], {
    cwd: root,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", KIOSK_ENV_FILE: configFile, PORT: String(PORT) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  serverProcess.stdout.on("data", (data) => console.log(`[server] ${data}`));
  serverProcess.stderr.on("data", (data) => console.error(`[server] ${data}`));
  serverProcess.on("exit", (code) => {
    if (!app.isQuitting && code !== 0) console.error(`Servidor encerrado com código ${code}.`);
  });
}

function waitForServer(timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const request = http.get(`http://127.0.0.1:${PORT}/healthz`, (response) => {
        response.resume();
        if (response.statusCode && response.statusCode < 500) return resolve();
        retry();
      });
      request.on("error", retry);
      request.setTimeout(1500, () => { request.destroy(); retry(); });
    };
    const retry = () => {
      if (Date.now() - startedAt >= timeoutMs) return reject(new Error("Servidor local não iniciou a tempo."));
      setTimeout(check, 250);
    };
    check();
  });
}

async function createWindow() {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === "media" || permission === "fullscreen");
  });
  const window = new BrowserWindow({
    fullscreen: true,
    kiosk: true,
    autoHideMenuBar: true,
    backgroundColor: "#071c2d",
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  await waitForServer();
  await window.loadURL(`http://127.0.0.1:${PORT}/totem/`);
  window.webContents.on("before-input-event", (event, input) => {
    if (input.key === "F11" || (input.key === "Escape" && input.type === "keyUp")) event.preventDefault();
  });
}

app.whenReady().then(async () => {
  startServer();
  try {
    await createWindow();
  } catch (error) {
    console.error(error);
    app.quit();
  }
});

app.on("before-quit", () => {
  app.isQuitting = true;
  if (serverProcess && !serverProcess.killed) serverProcess.kill();
});

app.on("window-all-closed", () => app.quit());
