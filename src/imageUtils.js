const MAX_BYTES = 5 * 1024 * 1024;

export function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Unable to read image: ${file.name}`));
    };

    image.src = objectUrl;
  });
}

function canvasToJpegBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Image compression failed."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}

async function compressUnder5MB(canvas) {
  let quality = 0.94;
  let blob = await canvasToJpegBlob(canvas, quality);

  while (blob.size > MAX_BYTES && quality > 0.45) {
    quality -= 0.07;
    blob = await canvasToJpegBlob(canvas, quality);
  }

  if (blob.size > MAX_BYTES) {
    blob = await canvasToJpegBlob(canvas, 0.4);
  }

  if (blob.size > MAX_BYTES) {
    throw new Error("Unable to reduce image below 5MB.");
  }

  return blob;
}

export async function resizeImage({
  file,
  targetWidth,
  targetHeight,
  resizeMode,
  paddingPercent,
  backgroundColor
}) {
  const image = await loadImage(file);
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const context = canvas.getContext("2d");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  context.fillStyle = backgroundColor;
  context.fillRect(0, 0, targetWidth, targetHeight);

  const paddingX = Math.round((targetWidth * paddingPercent) / 100);
  const paddingY = Math.round((targetHeight * paddingPercent) / 100);

  const availableWidth = Math.max(1, targetWidth - paddingX * 2);
  const availableHeight = Math.max(1, targetHeight - paddingY * 2);

  const sourceRatio = image.width / image.height;
  const targetRatio = availableWidth / availableHeight;

  let drawWidth;
  let drawHeight;

  if (resizeMode === "crop") {
    if (sourceRatio > targetRatio) {
      drawHeight = availableHeight;
      drawWidth = availableHeight * sourceRatio;
    } else {
      drawWidth = availableWidth;
      drawHeight = availableWidth / sourceRatio;
    }
  } else {
    if (sourceRatio > targetRatio) {
      drawWidth = availableWidth;
      drawHeight = availableWidth / sourceRatio;
    } else {
      drawHeight = availableHeight;
      drawWidth = availableHeight * sourceRatio;
    }
  }

  const offsetX = (targetWidth - drawWidth) / 2;
  const offsetY = (targetHeight - drawHeight) / 2;

  context.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);

  return compressUnder5MB(canvas);
}


export async function createIconPng(file, width, height, paddingPercent = 0) {
  const image = await loadImage(file);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.clearRect(0, 0, width, height);

  const padding = Math.round(Math.min(width, height) * Number(paddingPercent) / 100);
  const availableWidth = Math.max(1, width - padding * 2);
  const availableHeight = Math.max(1, height - padding * 2);
  const scale = Math.min(availableWidth / image.width, availableHeight / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;

  context.drawImage(
    image,
    (width - drawWidth) / 2,
    (height - drawHeight) / 2,
    drawWidth,
    drawHeight
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("Icon generation failed.")),
      "image/png"
    );
  });
}
