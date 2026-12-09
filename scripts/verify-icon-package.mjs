import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import {
  APPLE_APP_ICON_SPECS,
  APPLE_EXPORT_FILE_COUNT,
  ANDROID_ADAPTIVE_SPECS,
  ANDROID_EXPORT_FILE_COUNT,
  ANDROID_LEGACY_SPECS,
  MESSAGE_STICKER_ICON_SPECS
} from "../src/iconSpecs.js";

const DEBUG_URL = process.env.RESIZEKIT_DEBUG_URL || "http://127.0.0.1:9222";
const EXPECTED_FILE_COUNT = APPLE_EXPORT_FILE_COUNT + ANDROID_EXPORT_FILE_COUNT;

const expectedPaths = [
  ...APPLE_APP_ICON_SPECS.map(
    spec => `apple-devices/AppIcon.appiconset/${spec.filename}`
  ),
  "apple-devices/AppIcon.appiconset/Contents.json",
  ...MESSAGE_STICKER_ICON_SPECS.map(
    spec => `apple-devices/Messages Icon.stickersiconset/${spec.filename}`
  ),
  "apple-devices/Messages Icon.stickersiconset/Contents.json",
  ...ANDROID_LEGACY_SPECS.flatMap(([folder]) => [
    `android/${folder}/ic_launcher.png`,
    `android/${folder}/ic_launcher_round.png`
  ]),
  ...ANDROID_ADAPTIVE_SPECS.map(
    ([folder]) => `android/${folder}/ic_launcher_foreground.png`
  ),
  "android/drawable/ic_launcher_background.xml",
  "android/mipmap-anydpi-v26/ic_launcher.xml",
  "android/mipmap-anydpi-v26/ic_launcher_round.xml",
  "android/playstore-icon.png"
];

function pngDimensions(bytes) {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!signature.every((value, index) => bytes[index] === value)) {
    throw new Error("Invalid PNG signature in downloaded ZIP.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

async function connectCdp() {
  const targets = await (await fetch(`${DEBUG_URL}/json`)).json();
  const target = targets.find(item =>
    item.type === "page" && item.url.includes("127.0.0.1:5173")
  );
  if (!target) throw new Error("Chrome page target was not found.");

  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    id += 1;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });

  return { socket, send };
}

async function evaluate(send, expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

async function waitFor(check, timeoutMs = 120000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const value = await check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error("Timed out while verifying the icon package.");
}

const downloadDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "resizekit-icons-"));
const { socket, send } = await connectCdp();

try {
  try {
    await send("Browser.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: downloadDirectory,
      eventsEnabled: true
    });
  } catch {
    await send("Page.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: downloadDirectory
    });
  }

  await evaluate(send, `(() => {
    const button = [...document.querySelectorAll("button")]
      .find(item => item.textContent.includes("App Icon Generator"));
    button?.click();
    return Boolean(button);
  })()`);

  await waitFor(() => evaluate(send, `
    document.body.innerText.includes("One source. Every app icon.") &&
    Boolean(document.querySelector('input[type="file"]'))
  `));

  await evaluate(send, `(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const context = canvas.getContext("2d");
    const gradient = context.createLinearGradient(0, 0, 1024, 1024);
    gradient.addColorStop(0, "#4f46e5");
    gradient.addColorStop(1, "#06b6d4");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1024, 1024);
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.arc(512, 512, 250, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#111827";
    context.font = "bold 210px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("RK", 512, 530);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    const file = new File([blob], "verify-source.png", { type: "image/png" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const input = document.querySelector('input[type="file"]');
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return blob.size;
  })()`);

  await waitFor(() => evaluate(send, `document.body.innerText.includes("source ready")`));
  await evaluate(send, `(() => {
    const button = [...document.querySelectorAll("button")]
      .find(item => item.textContent.includes("Download all icons"));
    if (!button || button.disabled) throw new Error("Download button is unavailable.");
    button.click();
    return true;
  })()`);

  await waitFor(() => evaluate(send, `document.body.innerText.includes("files downloaded successfully")`));
  const zipPath = await waitFor(async () => {
    const files = await fs.readdir(downloadDirectory);
    const zipName = files.find(name => name.endsWith(".zip"));
    return zipName ? path.join(downloadDirectory, zipName) : null;
  });

  const archive = await JSZip.loadAsync(await fs.readFile(zipPath));
  const files = Object.values(archive.files).filter(entry => !entry.dir);
  if (files.length !== EXPECTED_FILE_COUNT) {
    throw new Error(`Expected ${EXPECTED_FILE_COUNT} files, found ${files.length}.`);
  }

  for (const expectedPath of expectedPaths) {
    if (!archive.file(expectedPath)) throw new Error(`Missing ${expectedPath}`);
  }
  const expectedPathSet = new Set(expectedPaths);
  const unexpectedPaths = files.filter(entry => !expectedPathSet.has(entry.name));
  if (unexpectedPaths.length) {
    throw new Error(
      `Unexpected files: ${unexpectedPaths.map(item => item.name).join(", ")}`
    );
  }

  const dimensionChecks = [
    ["apple-devices/AppIcon.appiconset/icon-ios-60x60@3x.png", 180, 180],
    ["apple-devices/AppIcon.appiconset/icon-ios-1024x1024.png", 1024, 1024],
    ["apple-devices/AppIcon.appiconset/icon-watchos-129x129@2x.png", 258, 258],
    ["apple-devices/Messages Icon.stickersiconset/icon-ios-1024x768.png", 1024, 768],
    ["android/mipmap-xxxhdpi/ic_launcher_foreground.png", 432, 432],
    ["android/playstore-icon.png", 512, 512]
  ];

  for (const [filePath, expectedWidth, expectedHeight] of dimensionChecks) {
    const dimensions = pngDimensions(await archive.file(filePath).async("uint8array"));
    if (dimensions.width !== expectedWidth || dimensions.height !== expectedHeight) {
      throw new Error(`${filePath} has incorrect dimensions.`);
    }
  }

  const appIconContents = JSON.parse(
    await archive.file("apple-devices/AppIcon.appiconset/Contents.json").async("string")
  );
  const stickerContents = JSON.parse(
    await archive.file("apple-devices/Messages Icon.stickersiconset/Contents.json").async("string")
  );
  if (appIconContents.images.length !== APPLE_APP_ICON_SPECS.length) {
    throw new Error("AppIcon Contents.json entry count is incorrect.");
  }
  if (stickerContents.images.length !== MESSAGE_STICKER_ICON_SPECS.length) {
    throw new Error("Messages Contents.json entry count is incorrect.");
  }

  console.log(JSON.stringify({
    passed: true,
    fileCount: files.length,
    pngCount: files.filter(entry => entry.name.endsWith(".png")).length,
    checkedDimensions: dimensionChecks.length,
    unexpectedFileCount: unexpectedPaths.length
  }, null, 2));
} finally {
  socket.close();
  await fs.rm(downloadDirectory, { recursive: true, force: true });
}
