import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import {
  APPLE_EXPORT_FILE_COUNT,
  APPLE_ICON_SIZE,
  ANDROID_ADAPTIVE_SPECS,
  ANDROID_EXPORT_FILE_COUNT,
  ANDROID_LEGACY_SPECS,
  COMMON_EXPORT_FILE_COUNT,
  GOOGLE_PLAY_ICON_SIZE,
  GOOGLE_PLAY_MAX_BYTES,
  IOS_IPADOS_ICON_SPECS,
  MACOS_ICON_SPECS,
  PLATFORMS,
  WATCH_ICON_COMPOSER_SIZE,
  WEB_EXPORT_FILE_COUNT,
  WEB_ICON_SPECS
} from "./iconSpecs";
import { createIconPng, loadImage } from "./imageUtils";

const MAX_SOURCE_BYTES = 20 * 1024 * 1024;

const PREVIEW_SPECS = {
  Apple: [
    ["App Store", 1024, "apple"],
    ["iPhone / iPad", 180, "apple"],
    ["Mac large", 512, "mac"],
    ["Mac small", 32, "mac"],
    ["Apple Watch", 1088, "watch"]
  ],
  Android: [
    ["Google Play", 512, "androidSquircle"],
    ["Adaptive xxxhdpi", 432, "androidCircle"],
    ["Legacy xxxhdpi", 192, "androidSquircle"],
    ["Legacy mdpi", 48, "androidCircle"]
  ],
  "Web / PWA": [
    ["PWA large", 512, "web"],
    ["PWA standard", 192, "web"],
    ["Apple touch", 180, "apple"],
    ["Favicon", 32, "web"]
  ]
};

function createIosContents() {
  return JSON.stringify(
    {
      images: IOS_IPADOS_ICON_SPECS.map(spec => ({
        filename: spec.name,
        idiom: spec.idiom,
        scale: spec.scale,
        size: spec.size
      })),
      info: { author: "xcode", version: 1 }
    },
    null,
    2
  );
}

function createWatchContents() {
  return JSON.stringify(
    {
      images: [
        {
          filename: "AppIcon-Watch-1024.png",
          idiom: "universal",
          platform: "watchos",
          size: "1024x1024"
        }
      ],
      info: { author: "xcode", version: 1 }
    },
    null,
    2
  );
}

function createMacContents() {
  return JSON.stringify(
    {
      images: MACOS_ICON_SPECS.map(spec => ({
        filename: spec.name,
        idiom: "mac",
        scale: spec.scale,
        size: `${spec.size}x${spec.size}`
      })),
      info: { author: "xcode", version: 1 }
    },
    null,
    2
  );
}

function createAndroidBackground(backgroundColor) {
  return `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="${backgroundColor.toUpperCase()}" />
</shape>
`;
}

function createAdaptiveIconXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;
}

function createAndroidManifestSnippet() {
  return `<application xmlns:android="http://schemas.android.com/apk/res/android"
    android:icon="@mipmap/ic_launcher"
    android:roundIcon="@mipmap/ic_launcher_round" />
`;
}

function createWebManifest(backgroundColor) {
  return JSON.stringify(
    {
      name: "App",
      short_name: "App",
      icons: [
        { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
        { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
      ],
      theme_color: backgroundColor,
      background_color: backgroundColor,
      display: "standalone"
    },
    null,
    2
  );
}

const APPLE_README = `Apple all-device icon export

iOS-iPadOS, macOS, and watchOS contain ready-to-copy Xcode asset catalogs.
Copy the required Assets.xcassets folder into the matching target and set the
App Icons Source build setting to AppIcon.

IconComposer-Artwork contains flattened source artwork. Import those PNG files
into Apple's Icon Composer on macOS to create a real layered AppIcon.icon file.
A browser cannot create Apple's proprietary layered .icon document directly.
`;

const ANDROID_README = `Android all-device launcher icon export

Copy app/src/main/res into your Android app. Adaptive icons use 108dp layers
and include a monochrome layer for themed launchers. Artwork padding matches
the value selected in the editor. Legacy mipmap PNGs support devices below
Android 8. Both standard and round launchers are included. Copy the two icon
attributes from AndroidManifest-snippet.xml into your application element.

Use google-play-icon-512.png only for the Google Play store listing.
`;

async function getPngDimensions(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 24 || !signature.every((value, index) => bytes[index] === value)) {
    throw new Error("A generated icon is not a valid PNG file.");
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

async function validateGeneratedPackage(zip, pngAssets, expectedFilesBeforeManifest) {
  const files = Object.values(zip.files).filter(entry => !entry.dir);
  if (files.length !== expectedFilesBeforeManifest) {
    throw new Error(
      `Package validation failed: expected ${expectedFilesBeforeManifest} files, found ${files.length}.`
    );
  }

  const seen = new Set();
  for (const asset of pngAssets) {
    if (seen.has(asset.path) || !zip.file(asset.path)) {
      throw new Error(`Package validation failed for ${asset.path}.`);
    }
    seen.add(asset.path);

    const actual = await getPngDimensions(asset.blob);
    if (actual.width !== asset.width || actual.height !== asset.height) {
      throw new Error(
        `${asset.path} is ${actual.width}x${actual.height}; expected ${asset.width}x${asset.height}.`
      );
    }
  }

  for (const entry of files) {
    if (entry.name.endsWith(".json") || entry.name.endsWith(".webmanifest")) {
      JSON.parse(await entry.async("string"));
    }
    if (entry.name.endsWith(".xml")) {
      const xml = new DOMParser().parseFromString(await entry.async("string"), "application/xml");
      if (xml.querySelector("parsererror")) {
        throw new Error(`${entry.name} is not valid XML.`);
      }
    }
  }

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    validated: true,
    fileCount: expectedFilesBeforeManifest + 1,
    pngAssets: pngAssets.map(({ path, width, height, blob }) => ({
      path,
      width,
      height,
      bytes: blob.size
    }))
  };
}

export default function IconPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [sourceInfo, setSourceInfo] = useState(null);
  const [selected, setSelected] = useState(new Set(PLATFORMS));
  const [activePreview, setActivePreview] = useState("Apple");
  const [fit, setFit] = useState("cover");
  const [padding, setPadding] = useState(0);
  const [scalePercent, setScalePercent] = useState(100);
  const [positionX, setPositionX] = useState(0);
  const [positionY, setPositionY] = useState(0);
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const fileCount = useMemo(() => {
    let count = COMMON_EXPORT_FILE_COUNT;
    if (selected.has("Apple")) count += APPLE_EXPORT_FILE_COUNT;
    if (selected.has("Android")) count += ANDROID_EXPORT_FILE_COUNT;
    if (selected.has("Web / PWA")) count += WEB_EXPORT_FILE_COUNT;
    return count;
  }, [selected]);

  const rasterCount = useMemo(() => {
    let count = 1;
    if (selected.has("Apple")) {
      count += IOS_IPADOS_ICON_SPECS.length + MACOS_ICON_SPECS.length + 3;
    }
    if (selected.has("Android")) {
      count += ANDROID_LEGACY_SPECS.length * 2 +
        ANDROID_ADAPTIVE_SPECS.length * 2 + 1;
    }
    if (selected.has("Web / PWA")) count += WEB_ICON_SPECS.length;
    return count;
  }, [selected]);

  const editorOptions = overrides => ({
    backgroundColor,
    fit,
    scalePercent,
    positionX,
    positionY,
    ...overrides
  });

  const chooseFile = async picked => {
    if (!picked) return;

    if (!picked.type.startsWith("image/")) {
      setMessage("Upload a PNG, JPG, or WebP image.");
      return;
    }

    if (picked.size > MAX_SOURCE_BYTES) {
      setMessage("Source image must be 20MB or less.");
      return;
    }

    try {
      const image = await loadImage(picked);
      setFile(picked);
      setPreview(URL.createObjectURL(picked));
      setSourceInfo({ width: image.width, height: image.height });
      setMessage(
        image.width >= 1024 && image.height >= 1024
          ? `${image.width} x ${image.height} source ready. Everything stays in this browser.`
          : `${image.width} x ${image.height} is usable, but 1024 x 1024 or larger gives sharper results.`
      );
    } catch (error) {
      setMessage(error.message || "Unable to read the icon image.");
    }
  };

  const toggle = platform => {
    setSelected(current => {
      const next = new Set(current);
      next.has(platform) ? next.delete(platform) : next.add(platform);
      return next;
    });
    setActivePreview(platform);
  };

  const resetEditor = () => {
    setFit("cover");
    setPadding(0);
    setScalePercent(100);
    setPositionX(0);
    setPositionY(0);
    setBackgroundColor("#ffffff");
  };

  const downloadIcons = async () => {
    if (!file || selected.size === 0) {
      setMessage("Upload an icon and select at least one platform.");
      return;
    }

    setBusy(true);
    setProgress(0);
    setMessage("Generating optimized icon files locally...");

    try {
      const zip = new JSZip();
      const pngAssets = [];
      let completed = 0;
      const makeIcon = async (width, height, iconPadding, options = {}) => {
        const blob = await createIconPng(
          file,
          width,
          height,
          iconPadding,
          editorOptions(options)
        );
        completed += 1;
        setProgress(Math.round((completed / rasterCount) * 100));
        return blob;
      };

      const addPng = async (
        path,
        width,
        height,
        iconPadding = padding,
        options = {}
      ) => {
        const blob = await makeIcon(width, height, iconPadding, options);
        zip.file(path, blob);
        pngAssets.push({ path, width, height, blob });
        return blob;
      };

      if (selected.has("Apple")) {
        const iosRoot =
          "AppIcons/Apple/iOS-iPadOS/Assets.xcassets/AppIcon.appiconset";
        for (const spec of IOS_IPADOS_ICON_SPECS) {
          await addPng(
            `${iosRoot}/${spec.name}`,
            spec.pixels,
            spec.pixels
          );
        }
        zip.file(`${iosRoot}/Contents.json`, createIosContents());

        const macRoot =
          "AppIcons/Apple/macOS/Assets.xcassets/AppIcon.appiconset";
        for (const spec of MACOS_ICON_SPECS) {
          await addPng(
            `${macRoot}/${spec.name}`,
            spec.pixels,
            spec.pixels
          );
        }
        zip.file(`${macRoot}/Contents.json`, createMacContents());

        const watchRoot =
          "AppIcons/Apple/watchOS/Assets.xcassets/AppIcon.appiconset";
        await addPng(
          `${watchRoot}/AppIcon-Watch-1024.png`,
          APPLE_ICON_SIZE,
          APPLE_ICON_SIZE
        );
        zip.file(`${watchRoot}/Contents.json`, createWatchContents());

        await addPng(
          "AppIcons/Apple/IconComposer-Artwork/Shared-1024.png",
          APPLE_ICON_SIZE,
          APPLE_ICON_SIZE
        );
        await addPng(
          "AppIcons/Apple/IconComposer-Artwork/Watch-1088.png",
          WATCH_ICON_COMPOSER_SIZE,
          WATCH_ICON_COMPOSER_SIZE
        );
        zip.file(
          "AppIcons/Apple/IconComposer-Artwork/README.txt",
          "Import these flattened PNG files into Apple Icon Composer on macOS.\n"
        );
        zip.file("AppIcons/Apple/README.txt", APPLE_README);
      }

      if (selected.has("Android")) {
        for (const [folder, pixels] of ANDROID_LEGACY_SPECS) {
          await addPng(
            `AppIcons/Android/app/src/main/res/${folder}/ic_launcher.png`,
            pixels,
            pixels
          );
          await addPng(
            `AppIcons/Android/app/src/main/res/${folder}/ic_launcher_round.png`,
            pixels,
            pixels,
            padding,
            { mask: "circle" }
          );
        }

        for (const [folder, pixels] of ANDROID_ADAPTIVE_SPECS) {
          await addPng(
            `AppIcons/Android/app/src/main/res/${folder}/ic_launcher_foreground.png`,
            pixels,
            pixels,
            padding,
            { backgroundColor: null }
          );
          await addPng(
            `AppIcons/Android/app/src/main/res/${folder}/ic_launcher_monochrome.png`,
            pixels,
            pixels,
            padding,
            { backgroundColor: null, monochrome: true }
          );
        }

        const androidRoot = "AppIcons/Android/app/src/main/res";
        zip.file(
          `${androidRoot}/drawable/ic_launcher_background.xml`,
          createAndroidBackground(backgroundColor)
        );
        zip.file(
          `${androidRoot}/mipmap-anydpi-v26/ic_launcher.xml`,
          createAdaptiveIconXml()
        );
        zip.file(
          `${androidRoot}/mipmap-anydpi-v26/ic_launcher_round.xml`,
          createAdaptiveIconXml()
        );

        const playIcon = await addPng(
          "AppIcons/Android/google-play-icon-512.png",
          GOOGLE_PLAY_ICON_SIZE,
          GOOGLE_PLAY_ICON_SIZE,
          padding,
          { maxBytes: GOOGLE_PLAY_MAX_BYTES }
        );
        if (playIcon.size > GOOGLE_PLAY_MAX_BYTES) {
          throw new Error(
            "Google Play icon is over 1MB. Reduce detail, zoom, or source complexity."
          );
        }
        zip.file(
          "AppIcons/Android/AndroidManifest-snippet.xml",
          createAndroidManifestSnippet()
        );
        zip.file("AppIcons/Android/README.txt", ANDROID_README);
      }

      if (selected.has("Web / PWA")) {
        for (const [name, pixels] of WEB_ICON_SPECS) {
          await addPng(
            `AppIcons/Web/${name}`,
            pixels,
            pixels
          );
        }
        zip.file(
          "AppIcons/Web/manifest.webmanifest",
          createWebManifest(backgroundColor)
        );
      }

      await addPng(
        "AppIcons/source-icon-1024.png",
        1024,
        1024,
        0
      );

      setMessage("Validating folders, files, and PNG dimensions...");
      const packageManifest = await validateGeneratedPackage(
        zip,
        pngAssets,
        fileCount - 1
      );
      zip.file(
        "AppIcons/package-manifest.json",
        JSON.stringify(packageManifest, null, 2)
      );

      setMessage("Packaging ZIP...");
      const output = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 }
      });
      const suffix = [...selected]
        .map(name => name.replace(/[^a-z0-9]+/gi, ""))
        .join("_");
      saveAs(output, `AppIcons_${suffix}_AllDevices.zip`);
      setProgress(100);
      setMessage(`${fileCount} files downloaded successfully.`);
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Icon generation failed.");
    } finally {
      setBusy(false);
    }
  };

  const renderIcon = mask => (
    <div
      className={`generatedIconVisual ${mask}`}
      style={{ backgroundColor }}
    >
      {preview && (
        <img
          src={preview}
          alt=""
          style={{
            objectFit: fit,
            padding: `${padding}%`,
            transform: `translate(${positionX}%, ${positionY}%) scale(${scalePercent / 100})`
          }}
        />
      )}
    </div>
  );

  return (
    <main className="iconPage iconStudioPage">
      <section className="iconStudioHero">
        <div>
          <p className="iconEyebrow">PRIVATE, IN-BROWSER ICON STUDIO</p>
          <h1>One source. Every app icon.</h1>
          <p>
            Crop, position, preview, and export production-ready Apple, Android,
            and Web/PWA icon packages without uploading your artwork to a server.
          </p>
        </div>
        <div className="studioStats">
          <span><strong>3</strong> platforms</span>
          <span><strong>{fileCount}</strong> files</span>
          <span><strong>0</strong> server uploads</span>
        </div>
      </section>

      <section className="iconStudio">
        <div className="studioMainColumn">
          <label
            className={`iconDrop studioDrop ${preview ? "hasIcon" : ""}`}
            onDragOver={event => event.preventDefault()}
            onDrop={event => {
              event.preventDefault();
              chooseFile(event.dataTransfer.files?.[0]);
            }}
          >
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={event => chooseFile(event.target.files?.[0])}
            />
            {preview ? (
              <div className="uploadedIcon studioUploadedIcon">
                {renderIcon("apple")}
                <div>
                  <strong>{file?.name}</strong>
                  <span>
                    {sourceInfo?.width} x {sourceInfo?.height} · Click or drop to replace
                  </span>
                </div>
              </div>
            ) : (
              <>
                <div className="uploadIcon">+</div>
                <strong>Drop your source icon here</strong>
                <span>PNG, JPG, or WebP · 1024 x 1024 recommended · Max 20MB</span>
              </>
            )}
          </label>

          <div className="studioSection">
            <div className="studioSectionHeading">
              <div>
                <span className="stepPill">01</span>
                <h2>Choose exports</h2>
              </div>
              <small>{fileCount} organized files</small>
            </div>
            <div className="platformButtons studioPlatformButtons">
              {PLATFORMS.map(platform => (
                <button
                  type="button"
                  key={platform}
                  className={selected.has(platform) ? "selectedIconPlatform" : ""}
                  onClick={() => toggle(platform)}
                >
                  <span>{selected.has(platform) ? "Selected" : "Select"}</span>
                  <strong>{platform}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="studioSection">
            <div className="studioSectionHeading">
              <div>
                <span className="stepPill">02</span>
                <h2>Fine-tune artwork</h2>
              </div>
              <button type="button" className="textButton" onClick={resetEditor}>
                Reset
              </button>
            </div>

            <div className="editorControlGrid">
              <label>
                Image fit
                <select value={fit} onChange={event => setFit(event.target.value)}>
                  <option value="cover">Crop to fill</option>
                  <option value="contain">Fit whole image</option>
                </select>
              </label>
              <label>
                Background
                <span className="colorControl">
                  <input
                    type="color"
                    value={backgroundColor}
                    onChange={event => setBackgroundColor(event.target.value)}
                  />
                  <code>{backgroundColor.toUpperCase()}</code>
                </span>
              </label>
              <label className="rangeControl">
                <span>Padding <b>{padding}%</b></span>
                <input
                  type="range"
                  min="0"
                  max="24"
                  value={padding}
                  onChange={event => setPadding(Number(event.target.value))}
                />
              </label>
              <label className="rangeControl">
                <span>Zoom <b>{scalePercent}%</b></span>
                <input
                  type="range"
                  min="80"
                  max="180"
                  value={scalePercent}
                  onChange={event => setScalePercent(Number(event.target.value))}
                />
              </label>
              <label className="rangeControl">
                <span>Horizontal <b>{positionX}</b></span>
                <input
                  type="range"
                  min="-40"
                  max="40"
                  value={positionX}
                  onChange={event => setPositionX(Number(event.target.value))}
                />
              </label>
              <label className="rangeControl">
                <span>Vertical <b>{positionY}</b></span>
                <input
                  type="range"
                  min="-40"
                  max="40"
                  value={positionY}
                  onChange={event => setPositionY(Number(event.target.value))}
                />
              </label>
            </div>
          </div>
        </div>

        <aside className="livePreviewPanel">
          <div className="studioSectionHeading">
            <div>
              <span className="stepPill">LIVE</span>
              <h2>Device preview</h2>
            </div>
          </div>
          <div className="devicePreviewStage">
            <div className="phonePreview iosPhone">
              <span className="phoneNotch" />
              {renderIcon("apple")}
              <b>My App</b>
              <small>iPhone</small>
            </div>
            <div className="phonePreview androidPhone">
              {renderIcon("androidCircle")}
              <b>My App</b>
              <small>Android</small>
            </div>
            <div className="watchPreview">
              {renderIcon("watch")}
              <small>Watch</small>
            </div>
          </div>
          <div className="privacyNote">
            <strong>Local processing</strong>
            <span>Your image never leaves this browser.</span>
          </div>
        </aside>
      </section>

      <section className="iconSizePreview">
        <div className="studioSectionHeading">
          <div>
            <span className="stepPill">03</span>
            <h2>Inspect generated sizes</h2>
          </div>
          <small>System masks are preview-only and are not baked into Apple icons.</small>
        </div>
        <div className="sizePreviewTabs">
          {PLATFORMS.map(platform => (
            <button
              type="button"
              key={platform}
              className={activePreview === platform ? "active" : ""}
              onClick={() => setActivePreview(platform)}
            >
              {platform}
            </button>
          ))}
        </div>
        <div className="sizePreviewGrid">
          {PREVIEW_SPECS[activePreview].map(([name, pixels, mask]) => (
            <article key={`${name}-${pixels}`}>
              {renderIcon(mask)}
              <strong>{name}</strong>
              <span>{pixels} x {pixels}px</span>
            </article>
          ))}
        </div>
      </section>

      <section className="downloadDock">
        <div>
          <strong>{file ? `${fileCount} files ready` : "Upload an icon to begin"}</strong>
          <span>Apple asset catalogs · Android Studio resources · Web manifest</span>
        </div>
        <button
          type="button"
          className="iconDownloadButton"
          onClick={downloadIcons}
          disabled={!file || busy || selected.size === 0}
        >
          {busy ? `Generating ${progress}%` : "Download all icons (.zip)"}
        </button>
      </section>

      {busy && (
        <div className="iconProgress" aria-label={`Generating icons ${progress}%`}>
          <div style={{ width: `${progress}%` }} />
        </div>
      )}
      {message && <p className="iconMessage studioMessage">{message}</p>}
    </main>
  );
}
