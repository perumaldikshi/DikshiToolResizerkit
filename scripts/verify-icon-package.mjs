import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";

const DEBUG_URL = process.env.RESIZEKIT_DEBUG_URL || "http://127.0.0.1:9222";
const EXPECTED_FILE_COUNT = 64;

const requiredPaths = [
  "AppIcons/apple-ios-Contents.json",
  "AppIcons/apple-ios-Icon-iPhone-60@3x.png",
  "AppIcons/apple-ios-Icon-iPad-83.5@2x.png",
  "AppIcons/apple-ios-Icon-AppStore-1024.png",
  "AppIcons/apple-macos-Contents.json",
  "AppIcons/apple-watchos-Contents.json",
  "AppIcons/apple-iconcomposer-Watch-1088.png",
  "AppIcons/android-mipmap-anydpi-v26-ic_launcher.xml",
  "AppIcons/android-mipmap-anydpi-v26-ic_launcher_round.xml",
  "AppIcons/android-mipmap-xxxhdpi-ic_launcher.png",
  "AppIcons/android-mipmap-xxxhdpi-ic_launcher_round.png",
  "AppIcons/android-mipmap-xxxhdpi-ic_launcher_foreground.png",
  "AppIcons/android-mipmap-xxxhdpi-ic_launcher_monochrome.png",
  "AppIcons/android-google-play-icon-512.png",
  "AppIcons/package-manifest.json"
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

  const nestedFiles = files.filter(entry =>
    !entry.name.startsWith("AppIcons/") ||
    entry.name.slice("AppIcons/".length).includes("/")
  );
  if (nestedFiles.length) {
    throw new Error(`Found nested files: ${nestedFiles.map(item => item.name).join(", ")}`);
  }

  for (const requiredPath of requiredPaths) {
    if (!archive.file(requiredPath)) throw new Error(`Missing ${requiredPath}`);
  }

  const dimensionChecks = [
    ["AppIcons/apple-ios-Icon-iPhone-60@3x.png", 180],
    ["AppIcons/apple-ios-Icon-AppStore-1024.png", 1024],
    ["AppIcons/apple-iconcomposer-Watch-1088.png", 1088],
    ["AppIcons/android-mipmap-xxxhdpi-ic_launcher_foreground.png", 432],
    ["AppIcons/android-google-play-icon-512.png", 512]
  ];

  for (const [filePath, expected] of dimensionChecks) {
    const dimensions = pngDimensions(await archive.file(filePath).async("uint8array"));
    if (dimensions.width !== expected || dimensions.height !== expected) {
      throw new Error(`${filePath} has incorrect dimensions.`);
    }
  }

  const manifest = JSON.parse(
    await archive.file("AppIcons/package-manifest.json").async("string")
  );
  if (
    !manifest.validated ||
    manifest.layout !== "single-folder-flat" ||
    manifest.fileCount !== EXPECTED_FILE_COUNT ||
    manifest.pngAssets.length !== 53
  ) {
    throw new Error("Package manifest validation failed.");
  }

  console.log(JSON.stringify({
    passed: true,
    fileCount: files.length,
    pngCount: manifest.pngAssets.length,
    checkedDimensions: dimensionChecks.length,
    nestedFileCount: nestedFiles.length
  }, null, 2));
} finally {
  socket.close();
  await fs.rm(downloadDirectory, { recursive: true, force: true });
}
