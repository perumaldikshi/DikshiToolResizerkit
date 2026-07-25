import { useMemo, useState } from "react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import {
  ANDROID_SPECS,
  IOS_ALL_PIXEL_SIZES,
  PLATFORMS
} from "./iconSpecs";
import { createIconPng, loadImage } from "./imageUtils";

const isAppleSelected = selected =>
  selected.has("iPhone") ||
  selected.has("iPad") ||
  selected.has("macOS") ||
  selected.has("watchOS");

function createFlatAppleContents() {
  const images = IOS_ALL_PIXEL_SIZES.map(pixels => ({
    filename: `${pixels}.png`,
    idiom: "universal",
    platform: "ios",
    scale: "1x",
    size: `${pixels}x${pixels}`
  }));

  return JSON.stringify(
    {
      images,
      info: {
        author: "xcode",
        version: 1
      }
    },
    null,
    2
  );
}

export default function IconPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [selected, setSelected] = useState(new Set(PLATFORMS));
  const [padding, setPadding] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const appleSelected = isAppleSelected(selected);

  const fileCount = useMemo(() => {
    let count = 1;

    if (isAppleSelected(selected)) {
      count += IOS_ALL_PIXEL_SIZES.length + 1;
    }

    if (selected.has("Android")) {
      count += ANDROID_SPECS.length * 2 + 1;
    }

    return count;
  }, [selected]);

  const chooseFile = async picked => {
    if (!picked) return;

    if (!picked.type.startsWith("image/")) {
      setMessage("PNG அல்லது JPG icon மட்டும் upload செய்யவும்.");
      return;
    }

    const image = await loadImage(picked);

    if (preview) {
      URL.revokeObjectURL(preview);
    }

    setFile(picked);
    setPreview(URL.createObjectURL(picked));

    setMessage(
      image.width === 1024 && image.height === 1024
        ? "1024×1024 icon ready."
        : `Current size ${image.width}×${image.height}. Best result-க்கு 1024×1024 use செய்யவும்.`
    );
  };

  const toggle = platform => {
    setSelected(current => {
      const next = new Set(current);
      next.has(platform) ? next.delete(platform) : next.add(platform);
      return next;
    });
  };

  const downloadIcons = async () => {
    if (!file || selected.size === 0) {
      setMessage("Icon upload செய்து குறைந்தது ஒரு platform select செய்யவும்.");
      return;
    }

    setBusy(true);
    setMessage("Generating icon files...");

    try {
      const zip = new JSZip();

      /*
        Selecting any Apple platform generates the same complete flat icon set.
        This matches the requested folder format:
        AppIcon.appiconset/16.png ... 1024.png + Contents.json
      */
      if (appleSelected) {
        for (const pixels of IOS_ALL_PIXEL_SIZES) {
          zip.file(
            `AppIcons/iOS/AppIcon.appiconset/${pixels}.png`,
            await createIconPng(file, pixels, pixels, padding)
          );
        }

        zip.file(
          "AppIcons/iOS/AppIcon.appiconset/Contents.json",
          createFlatAppleContents()
        );
      }

      if (selected.has("Android")) {
        for (const [folder, pixels] of ANDROID_SPECS) {
          const iconBlob = await createIconPng(file, pixels, pixels, padding);

          zip.file(
            `AppIcons/Android/app/src/main/res/${folder}/ic_launcher.png`,
            iconBlob
          );

          zip.file(
            `AppIcons/Android/app/src/main/res/${folder}/ic_launcher_round.png`,
            iconBlob
          );
        }

        zip.file(
          "AppIcons/Android/playstore-icon-512.png",
          await createIconPng(file, 512, 512, padding)
        );
      }

      zip.file(
        "AppIcons/source-icon-1024.png",
        await createIconPng(file, 1024, 1024, padding)
      );

      const output = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 }
      });

      const zipName =
        appleSelected && selected.has("Android")
          ? "AppIcons_iOS_Android.zip"
          : appleSelected
          ? "AppIcons_iOS.zip"
          : "AppIcons_Android.zip";

      saveAs(output, zipName);
      setMessage(`${fileCount} icon files downloaded.`);
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Icon generation failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="iconPage">
      <section className="iconHero">
        <p className="iconEyebrow">APP ICON GENERATOR</p>
        <h1>Resize your app icon for every platform.</h1>
        <p>
          Upload a 1024×1024 image. Selecting iPhone, iPad, macOS or watchOS
          creates the same complete iOS icon folder with files named by pixel
          size.
        </p>
      </section>

      <section className="iconSummary">
        <div className="iconCards">
          {["iPhone", "iPad", "macOS", "watchOS"].map(name => (
            <article key={name}>
              <strong>{name}</strong>
              <span>
                {selected.has(name)
                  ? "Complete iOS icon set"
                  : "Not selected"}
              </span>
            </article>
          ))}
        </div>

        <article className="iconTree">
          <strong>AppIcon.appiconset/</strong>
          <span>├ 16.png · 20.png · 29.png · 32.png</span>
          <span>├ 40.png · 50.png · 57.png · 58.png</span>
          <span>├ 60.png · 64.png · 72.png · 76.png</span>
          <span>├ 80.png · 87.png · 100.png · 114.png</span>
          <span>├ 120.png · 128.png · 144.png · 152.png</span>
          <span>├ 167.png · 180.png · 256.png · 512.png</span>
          <span>├ 1024.png</span>
          <b>└ Contents.json</b>
        </article>
      </section>

      <section className="iconTool">
        <label
          className="iconDrop"
          onDragOver={event => event.preventDefault()}
          onDrop={event => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files?.[0]);
          }}
        >
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={event => chooseFile(event.target.files?.[0])}
          />

          {preview ? (
            <div className="uploadedIcon">
              <img src={preview} alt="Uploaded app icon" />
              <strong>{file?.name}</strong>
              <span>Click or drop another icon to replace</span>
            </div>
          ) : (
            <>
              <div className="uploadIcon">↥</div>
              <strong>Click or drag your icon here</strong>
              <span>1024 × 1024 · PNG or JPG</span>
            </>
          )}
        </label>

        <div className="platformRow">
          <span>EXPORT FOR</span>

          <div className="platformButtons">
            {PLATFORMS.map(platform => (
              <button
                type="button"
                key={platform}
                className={selected.has(platform) ? "selectedIconPlatform" : ""}
                onClick={() => toggle(platform)}
              >
                {selected.has(platform) ? "✓ " : ""}
                {platform}
              </button>
            ))}
          </div>
        </div>


        <div className="iconOptionRow">
          <label>
            Icon safe padding
            <select
              value={padding}
              onChange={event => setPadding(event.target.value)}
            >
              <option value="0">No padding</option>
              <option value="4">Small – 4%</option>
              <option value="8">Medium – 8%</option>
              <option value="12">Large – 12%</option>
            </select>
          </label>

          <p>→ {fileCount} files · flat iOS icon format</p>
        </div>

        <button
          type="button"
          className="iconDownloadButton"
          onClick={downloadIcons}
          disabled={!file || busy}
        >
          {busy
            ? "Generating icons..."
            : `↓ Download ${fileCount} files (.zip)`}
        </button>

        {message && <p className="iconMessage">{message}</p>}
      </section>
    </main>
  );
}
