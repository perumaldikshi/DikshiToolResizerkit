import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import {
  filterDeviceSizes,
  getCategories,
  getCategory,
  getDeviceName,
  getOutputPath,
  orientedSize
} from "./deviceSizes";
import { resizeImage } from "./imageUtils";

const MAX_IMAGES = 10;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function ScreenshotPage() {
  const [files, setFiles] = useState([]);
  const [downloadTarget, setDownloadTarget] = useState("all");
  const [orientation, setOrientation] = useState("portrait");
  const [resizeMode, setResizeMode] = useState("contain");
  const [paddingPercent, setPaddingPercent] = useState(4);
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [previewItems, setPreviewItems] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [activeCategory, setActiveCategory] = useState("iPhone Dynamic Island");

  const selectedDeviceSizes = useMemo(
    () => filterDeviceSizes(downloadTarget),
    [downloadTarget]
  );

  const totalOutputs = files.length * selectedDeviceSizes.length;

  const availableCategories = useMemo(
    () => getCategories(selectedDeviceSizes),
    [selectedDeviceSizes]
  );

  useEffect(() => {
    return () => {
      previewItems.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [previewItems]);

  const resetPreview = () => {
    previewItems.forEach((item) => URL.revokeObjectURL(item.url));
    setPreviewItems([]);
    setShowPreview(false);
  };

  const handleFiles = (event) => {
    resetPreview();

    const selected = Array.from(event.target.files || []);
    const imageFiles = selected.filter((file) => file.type.startsWith("image/"));
    const validFiles = imageFiles.filter((file) => file.size <= MAX_UPLOAD_BYTES);
    const rejectedCount = imageFiles.length - validFiles.length;
    const limitedFiles = validFiles.slice(0, MAX_IMAGES);

    setFiles(limitedFiles);

    if (rejectedCount > 0) {
      setMessage(
        `${rejectedCount} image(s) rejected. Upload image size must be 5MB or less.`
      );
    } else if (validFiles.length > MAX_IMAGES) {
      setMessage("Maximum 10 images only. First 10 images selected.");
    } else {
      setMessage(`${limitedFiles.length} image(s) selected.`);
    }
  };

  const removeFile = (index) => {
    resetPreview();
    setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
  };

  const clearAll = () => {
    resetPreview();
    setFiles([]);
    setProgress(0);
    setMessage("");
  };

  const handleTargetChange = (value) => {
    resetPreview();
    setDownloadTarget(value);

    if (value === "apple") setActiveCategory("iPhone Dynamic Island");
    else if (value === "android") setActiveCategory("Android Phone");
    else setActiveCategory("iPhone Dynamic Island");
  };

  const generatePreview = async () => {
    if (files.length === 0) {
      setMessage("Upload at least one image.");
      return;
    }

    resetPreview();
    setIsPreviewing(true);
    setProgress(0);
    setMessage("Generating category-wise preview...");

    try {
      const items = [];
      let completed = 0;

      for (const size of selectedDeviceSizes) {
        const outputSize = orientedSize(size, orientation);

        for (let index = 0; index < files.length; index += 1) {
          const blob = await resizeImage({
            file: files[index],
            targetWidth: outputSize.width,
            targetHeight: outputSize.height,
            resizeMode,
            paddingPercent: Number(paddingPercent),
            backgroundColor
          });

          items.push({
            id: `${size.platform}-${size.device}-${size.folder}-${index}`,
            category: getCategory(size),
            deviceName: getDeviceName(size, outputSize),
            fileName: `Screenshot${index + 1}.jpg`,
            width: outputSize.width,
            height: outputSize.height,
            sizeMB: (blob.size / 1024 / 1024).toFixed(2),
            url: URL.createObjectURL(blob)
          });

          completed += 1;
          setProgress(Math.round((completed / totalOutputs) * 100));
        }
      }

      setPreviewItems(items);
      setActiveCategory(availableCategories[0]);
      setShowPreview(true);
      setMessage("Preview generated successfully.");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Unable to generate preview.");
    } finally {
      setIsPreviewing(false);
    }
  };

  const exportZip = async () => {
    if (files.length === 0) {
      setMessage("Upload at least one image.");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setMessage("Resizing and compressing images...");

    try {
      const zip = new JSZip();
      let completed = 0;

      for (const size of selectedDeviceSizes) {
        const outputSize = orientedSize(size, orientation);

        for (let index = 0; index < files.length; index += 1) {
          const outputName = `Screenshot${index + 1}.jpg`;

          const resizedBlob = await resizeImage({
            file: files[index],
            targetWidth: outputSize.width,
            targetHeight: outputSize.height,
            resizeMode,
            paddingPercent: Number(paddingPercent),
            backgroundColor
          });

          zip.file(getOutputPath(size, outputName, outputSize), resizedBlob);

          completed += 1;
          setProgress(Math.round((completed / totalOutputs) * 100));
        }
      }

      const fileName =
        downloadTarget === "apple"
          ? "PhotoResized_Apple.zip"
          : downloadTarget === "android"
          ? "PhotoResized_Android.zip"
          : "PhotoResized_All.zip";

      setMessage("Creating ZIP file...");
      const zipBlob = await zip.generateAsync({
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 }
      });

      saveAs(zipBlob, fileName);
      setMessage(`${fileName} exported successfully.`);
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Unable to export images.");
    } finally {
      setIsProcessing(false);
    }
  };

  const visiblePreviewItems = previewItems.filter(
    (item) => item.category === activeCategory
  );

  return (
    <main className="page">
      <section className="card">
        <div className="heading">
          <div>
            <p className="eyebrow">App Store 2026 + Google Play</p>
            <h1>Photo Resized Exporter</h1>
            <p className="subtitle">
              Select Apple, Android or All. Only the selected platform folders
              will be generated in the downloaded ZIP file.
            </p>
          </div>
          <div className="badge">Max 10 · 5MB Each</div>
        </div>

        <div className="platformSelector">
          <span>Download Platform</span>
          <div className="platformOptions">
            {[
              ["apple", "Apple"],
              ["android", "Android"],
              ["all", "All"]
            ].map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={downloadTarget === value ? "selectedPlatform" : ""}
                onClick={() => handleTargetChange(value)}
                disabled={isProcessing || isPreviewing}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <label className="uploadBox">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={handleFiles}
            disabled={isProcessing || isPreviewing}
          />
          <span className="uploadTitle">Choose screenshots</span>
          <span className="uploadHint">
            PNG, JPG or WEBP · Each input image must be 5MB or less
          </span>
        </label>

        <div className="controlsGrid">
          <label>
            Orientation
            <select
              value={orientation}
              onChange={(event) => {
                resetPreview();
                setOrientation(event.target.value);
              }}
              disabled={isProcessing || isPreviewing}
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </label>

          <label>
            Photo mode
            <select
              value={resizeMode}
              onChange={(event) => {
                resetPreview();
                setResizeMode(event.target.value);
              }}
              disabled={isProcessing || isPreviewing}
            >
              <option value="contain">Exact Fit - No Crop</option>
              <option value="crop">Center Crop - Fill Screen</option>
            </select>
          </label>

          <label>
            Padding
            <select
              value={paddingPercent}
              onChange={(event) => {
                resetPreview();
                setPaddingPercent(event.target.value);
              }}
              disabled={isProcessing || isPreviewing}
            >
              <option value="0">No Padding</option>
              <option value="2">Small - 2%</option>
              <option value="4">Normal - 4%</option>
              <option value="6">Medium - 6%</option>
              <option value="8">Large - 8%</option>
            </select>
          </label>

          <label>
            Background
            <input
              className="colorInput"
              type="color"
              value={backgroundColor}
              onChange={(event) => {
                resetPreview();
                setBackgroundColor(event.target.value);
              }}
              disabled={isProcessing || isPreviewing}
            />
          </label>
        </div>

        <div className="selectionSummary">
          <strong>
            Selected:{" "}
            {downloadTarget === "apple"
              ? "Apple only"
              : downloadTarget === "android"
              ? "Android only"
              : "Apple + Android"}
          </strong>
          <span>{selectedDeviceSizes.length} accepted-size folders will be generated.</span>
        </div>

        {(downloadTarget === "apple" || downloadTarget === "all") && (
          <div className="appleScreenshotNotice">
            <strong>Latest Apple screenshot groups</strong>
            <span>
              Dynamic Island medium · iPhone Duo outer/inner · iPad 13-inch ·
              Apple Watch Ultra/Series
            </span>
            <small>
              Exact-size, high-quality resize. Apple Watch screenshots stay portrait
              even when Landscape is selected.
            </small>
          </div>
        )}

        <div className="actionRow">
          <button
            className="secondaryButton"
            type="button"
            onClick={clearAll}
            disabled={isProcessing || isPreviewing || files.length === 0}
          >
            Clear All
          </button>
        </div>

        {files.length > 0 && (
          <div className="fileSection">
            <div className="sectionTitle">
              <h2>Selected Images</h2>
              <span>{files.length} / {MAX_IMAGES}</span>
            </div>

            <div className="fileGrid">
              {files.map((file, index) => (
                <article className="fileCard" key={`${file.name}-${index}`}>
                  <div>
                    <strong>Screenshot{index + 1}.jpg</strong>
                    <p>{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    disabled={isProcessing || isPreviewing}
                  >
                    Remove
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}

        <div className="buttonGrid">
          <button
            type="button"
            className="previewButton"
            onClick={generatePreview}
            disabled={isProcessing || isPreviewing || files.length === 0}
          >
            {isPreviewing ? "Generating Preview..." : "Preview Selected Platform"}
          </button>

          <button
            type="button"
            className="primaryButton"
            onClick={exportZip}
            disabled={isProcessing || isPreviewing || files.length === 0}
          >
            {isProcessing
              ? "Processing..."
              : `Download ${
                  downloadTarget === "apple"
                    ? "Apple"
                    : downloadTarget === "android"
                    ? "Android"
                    : "All"
                } ZIP`}
          </button>
        </div>

        {(isProcessing || isPreviewing) && (
          <div className="progressWrap">
            <div className="progressText">
              <span>{isPreviewing ? "Generating Preview" : "Processing"}</span>
              <strong>{progress}%</strong>
            </div>
            <div className="progressBar">
              <div style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {message && <p className="message">{message}</p>}
      </section>

      {showPreview && (
        <section className="previewPanel">
          <div className="previewHeader">
            <div>
              <p className="eyebrow">Generated Preview</p>
              <h2>Category-wise Images</h2>
            </div>
            <button
              type="button"
              className="closeButton"
              onClick={() => setShowPreview(false)}
            >
              Close Preview
            </button>
          </div>

          <div className="categoryTabs">
            {availableCategories.map((category) => {
              const count = previewItems.filter(
                (item) => item.category === category
              ).length;

              return (
                <button
                  type="button"
                  key={category}
                  className={activeCategory === category ? "activeTab" : ""}
                  onClick={() => setActiveCategory(category)}
                >
                  {category} ({count})
                </button>
              );
            })}
          </div>

          <div className="previewGrid">
            {visiblePreviewItems.map((item) => (
              <article className="previewCard" key={item.id}>
                <div className="previewImageWrap">
                  <img src={item.url} alt={`${item.deviceName} ${item.fileName}`} />
                </div>
                <div className="previewMeta">
                  <strong>{item.deviceName}</strong>
                  <span>{item.fileName}</span>
                  <span>{item.width} × {item.height} px</span>
                  <span>{item.sizeMB} MB</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

export default ScreenshotPage;
