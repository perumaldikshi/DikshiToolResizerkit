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
  const maximumQualityBlob = await canvasToJpegBlob(canvas, 1);
  if (maximumQualityBlob.size <= MAX_BYTES) return maximumQualityBlob;

  let minimumQuality = 0.4;
  let maximumQuality = 1;
  let bestBlob = await canvasToJpegBlob(canvas, minimumQuality);

  if (bestBlob.size > MAX_BYTES) {
    throw new Error("Unable to reduce image below 5MB.");
  }

  // Find the highest JPEG quality that still satisfies the file-size limit.
  for (let attempt = 0; attempt < 9; attempt += 1) {
    const quality = (minimumQuality + maximumQuality) / 2;
    const candidate = await canvasToJpegBlob(canvas, quality);

    if (candidate.size <= MAX_BYTES) {
      bestBlob = candidate;
      minimumQuality = quality;
    } else {
      maximumQuality = quality;
    }
  }

  return bestBlob;
}

function requirePositiveNumber(value, label) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
}

export function calculateResizeGeometry({
  sourceWidth,
  sourceHeight,
  targetWidth,
  targetHeight,
  resizeMode,
  paddingPercent
}) {
  requirePositiveNumber(sourceWidth, "Source width");
  requirePositiveNumber(sourceHeight, "Source height");
  requirePositiveNumber(targetWidth, "Target width");
  requirePositiveNumber(targetHeight, "Target height");

  const safePadding = Math.min(45, Math.max(0, Number(paddingPercent) || 0));
  const paddingX = Math.round((targetWidth * safePadding) / 100);
  const paddingY = Math.round((targetHeight * safePadding) / 100);
  const availableWidth = Math.max(1, targetWidth - paddingX * 2);
  const availableHeight = Math.max(1, targetHeight - paddingY * 2);
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = availableWidth / availableHeight;

  if (resizeMode === "crop") {
    let cropWidth = sourceWidth;
    let cropHeight = sourceHeight;

    if (sourceRatio > targetRatio) {
      cropWidth = sourceHeight * targetRatio;
    } else {
      cropHeight = sourceWidth / targetRatio;
    }

    return {
      source: {
        x: (sourceWidth - cropWidth) / 2,
        y: (sourceHeight - cropHeight) / 2,
        width: cropWidth,
        height: cropHeight
      },
      destination: {
        x: paddingX,
        y: paddingY,
        width: availableWidth,
        height: availableHeight
      }
    };
  }

  const scale = Math.min(
    availableWidth / sourceWidth,
    availableHeight / sourceHeight
  );
  const drawWidth = Math.max(1, Math.round(sourceWidth * scale));
  const drawHeight = Math.max(1, Math.round(sourceHeight * scale));

  return {
    source: { x: 0, y: 0, width: sourceWidth, height: sourceHeight },
    destination: {
      x: Math.round((targetWidth - drawWidth) / 2),
      y: Math.round((targetHeight - drawHeight) / 2),
      width: drawWidth,
      height: drawHeight
    }
  };
}

function createResizeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function configureContext(context) {
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
}

function drawImageHighQuality(context, image, geometry) {
  const destination = geometry.destination;
  let currentSource = image;
  let source = { ...geometry.source };

  // Downscale in steps so UI text and thin lines remain sharper than with one
  // very large browser-canvas reduction.
  while (
    source.width > destination.width * 2 ||
    source.height > destination.height * 2
  ) {
    const nextScale = Math.max(
      0.5,
      destination.width / source.width,
      destination.height / source.height
    );
    const nextWidth = Math.round(source.width * nextScale);
    const nextHeight = Math.round(source.height * nextScale);
    const nextCanvas = createResizeCanvas(nextWidth, nextHeight);
    const nextContext = nextCanvas.getContext("2d");
    configureContext(nextContext);
    nextContext.drawImage(
      currentSource,
      source.x,
      source.y,
      source.width,
      source.height,
      0,
      0,
      nextWidth,
      nextHeight
    );

    currentSource = nextCanvas;
    source = { x: 0, y: 0, width: nextWidth, height: nextHeight };
  }

  context.drawImage(
    currentSource,
    source.x,
    source.y,
    source.width,
    source.height,
    destination.x,
    destination.y,
    destination.width,
    destination.height
  );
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
  const canvas = createResizeCanvas(targetWidth, targetHeight);

  const context = canvas.getContext("2d");
  configureContext(context);

  context.fillStyle = backgroundColor;
  context.fillRect(0, 0, targetWidth, targetHeight);

  const geometry = calculateResizeGeometry({
    sourceWidth: image.naturalWidth || image.width,
    sourceHeight: image.naturalHeight || image.height,
    targetWidth,
    targetHeight,
    resizeMode,
    paddingPercent
  });

  drawImageHighQuality(context, image, geometry);

  return compressUnder5MB(canvas);
}

export function calculateIconGeometry({
  sourceWidth,
  sourceHeight,
  targetWidth,
  targetHeight,
  paddingPercent = 0,
  fit = "contain",
  scalePercent = 100,
  positionX = 0,
  positionY = 0
}) {
  requirePositiveNumber(sourceWidth, "Source width");
  requirePositiveNumber(sourceHeight, "Source height");
  requirePositiveNumber(targetWidth, "Target width");
  requirePositiveNumber(targetHeight, "Target height");

  const safePadding = Math.max(0, Number(paddingPercent) || 0);
  const padding = Math.min(targetWidth, targetHeight) * safePadding / 100;
  const availableWidth = Math.max(1, targetWidth - padding * 2);
  const availableHeight = Math.max(1, targetHeight - padding * 2);
  const baseScale =
    fit === "cover"
      ? Math.max(availableWidth / sourceWidth, availableHeight / sourceHeight)
      : Math.min(availableWidth / sourceWidth, availableHeight / sourceHeight);
  const scale = baseScale * Math.max(0.1, (Number(scalePercent) || 0) / 100);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;

  return {
    x: (targetWidth - width) / 2 + (Number(positionX) || 0) / 100 * targetWidth,
    y: (targetHeight - height) / 2 + (Number(positionY) || 0) / 100 * targetHeight,
    width,
    height
  };
}


export async function createIconPng(
  file,
  width,
  height,
  paddingPercent = 0,
  {
    backgroundColor = null,
    monochrome = false,
    fit = "contain",
    scalePercent = 100,
    positionX = 0,
    positionY = 0,
    mask = null,
    maxBytes = null
  } = {}
) {
  const image = await loadImage(file);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";

  context.clearRect(0, 0, width, height);
  context.save();

  if (mask === "circle") {
    context.beginPath();
    context.arc(width / 2, height / 2, Math.min(width, height) / 2, 0, Math.PI * 2);
    context.clip();
  }

  if (backgroundColor) {
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, width, height);
  }

  const geometry = calculateIconGeometry({
    sourceWidth: image.naturalWidth || image.width,
    sourceHeight: image.naturalHeight || image.height,
    targetWidth: width,
    targetHeight: height,
    paddingPercent,
    fit,
    scalePercent,
    positionX,
    positionY
  });

  context.drawImage(
    image,
    geometry.x,
    geometry.y,
    geometry.width,
    geometry.height
  );

  context.restore();

  if (monochrome) {
    const imageData = context.getImageData(0, 0, width, height);
    const pixels = imageData.data;
    const originalAlpha = new Uint8ClampedArray(pixels.length / 4);
    const borderX = Math.max(1, Math.floor(width * 0.12));
    const borderY = Math.max(1, Math.floor(height * 0.12));
    let red = 0;
    let green = 0;
    let blue = 0;
    let weight = 0;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const pixelIndex = y * width + x;
        const index = pixelIndex * 4;
        const alpha = pixels[index + 3];
        originalAlpha[pixelIndex] = alpha;

        if (
          alpha > 32 &&
          (x < borderX || x >= width - borderX || y < borderY || y >= height - borderY)
        ) {
          red += pixels[index] * alpha;
          green += pixels[index + 1] * alpha;
          blue += pixels[index + 2] * alpha;
          weight += alpha;
        }
      }
    }

    const backgroundRed = weight ? red / weight : 0;
    const backgroundGreen = weight ? green / weight : 0;
    const backgroundBlue = weight ? blue / weight : 0;
    const backgroundLuminance =
      backgroundRed * 0.2126 + backgroundGreen * 0.7152 + backgroundBlue * 0.0722;
    let alphaTotal = 0;

    for (let index = 0; index < pixels.length; index += 4) {
      if (weight) {
        const colorDistance = Math.hypot(
          pixels[index] - backgroundRed,
          pixels[index + 1] - backgroundGreen,
          pixels[index + 2] - backgroundBlue
        ) / 441.673;
        const luminance =
          pixels[index] * 0.2126 +
          pixels[index + 1] * 0.7152 +
          pixels[index + 2] * 0.0722;
        const luminanceDistance = Math.abs(luminance - backgroundLuminance) / 255;
        const strength = Math.min(1, Math.max(colorDistance, luminanceDistance) * 3);
        pixels[index + 3] = Math.round(pixels[index + 3] * strength);
      }

      alphaTotal += pixels[index + 3];
      pixels[index] = 255;
      pixels[index + 1] = 255;
      pixels[index + 2] = 255;
    }

    if (alphaTotal < pixels.length / 16) {
      for (let pixelIndex = 0; pixelIndex < originalAlpha.length; pixelIndex += 1) {
        pixels[pixelIndex * 4 + 3] = originalAlpha[pixelIndex];
      }
    }

    context.putImageData(imageData, 0, 0);
  }

  const encodePng = () => new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("Icon generation failed.")),
      "image/png"
    );
  });

  let blob = await encodePng();
  if (!maxBytes || blob.size <= maxBytes) return blob;

  for (const colorMask of [0xfc, 0xf8, 0xf0, 0xe0]) {
    const imageData = context.getImageData(0, 0, width, height);
    const pixels = imageData.data;
    for (let index = 0; index < pixels.length; index += 4) {
      pixels[index] &= colorMask;
      pixels[index + 1] &= colorMask;
      pixels[index + 2] &= colorMask;
    }
    context.putImageData(imageData, 0, 0);
    blob = await encodePng();
    if (blob.size <= maxBytes) return blob;
  }

  return blob;
}
