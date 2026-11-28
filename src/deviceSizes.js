export const DEVICE_SIZES = [
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "iPhone Dynamic Island (medium display)",
    category: "iPhone Dynamic Island",
    folder: "1179x2556",
    width: 1179,
    height: 2556
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "iPhone Dynamic Island (medium display)",
    category: "iPhone Dynamic Island",
    folder: "1206x2622",
    width: 1206,
    height: 2622
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "iPhone Duo",
    category: "iPhone Duo",
    folder: "Outer Display - 1398x2034",
    variant: "Outer Display",
    width: 1398,
    height: 2034
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "iPhone Duo",
    category: "iPhone Duo",
    folder: "Inner Display - 2007x2853",
    variant: "Inner Display",
    width: 2007,
    height: 2853
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "iPad 13-inch display",
    category: "iPad 13-inch",
    folder: "2048x2732",
    width: 2048,
    height: 2732
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "iPad 13-inch display",
    category: "iPad 13-inch",
    folder: "2064x2752",
    width: 2064,
    height: 2752
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "Apple Watch",
    category: "Apple Watch",
    folder: "Ultra 4 and Ultra 3 - 422x514",
    variant: "Ultra 4 / Ultra 3",
    width: 422,
    height: 514,
    portraitOnly: true
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "Apple Watch",
    category: "Apple Watch",
    folder: "Ultra 2 and Ultra - 410x502",
    variant: "Ultra 2 / Ultra",
    width: 410,
    height: 502,
    portraitOnly: true
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "Apple Watch",
    category: "Apple Watch",
    folder: "Series 12 11 and 10 - 416x496",
    variant: "Series 12 / 11 / 10",
    width: 416,
    height: 496,
    portraitOnly: true
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "Apple Watch",
    category: "Apple Watch",
    folder: "Series 9 8 and 7 - 396x484",
    variant: "Series 9 / 8 / 7",
    width: 396,
    height: 484,
    portraitOnly: true
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "Apple Watch",
    category: "Apple Watch",
    folder: "Series 6 5 4 and SE - 368x448",
    variant: "Series 6 / 5 / 4 / SE",
    width: 368,
    height: 448,
    portraitOnly: true
  },
  {
    platform: "Apple",
    rootFolder: "Apple",
    device: "Apple Watch",
    category: "Apple Watch",
    folder: "Series 3 2 and 1 - 312x390",
    variant: "Series 3 / 2 / 1",
    width: 312,
    height: 390,
    portraitOnly: true
  },
  {
    platform: "Android",
    rootFolder: "Android",
    device: "Phone",
    category: "Android Phone",
    folder: "1080x1920",
    width: 1080,
    height: 1920
  },
  {
    platform: "Android",
    rootFolder: "Android",
    device: "Tablet",
    category: "Android Tablet",
    folder: "7-inch - 1200x1920",
    width: 1200,
    height: 1920
  },
  {
    platform: "Android",
    rootFolder: "Android",
    device: "Tablet",
    category: "Android Tablet",
    folder: "10-inch - 1600x2560",
    width: 1600,
    height: 2560
  }
];

export function orientedSize(size, orientation) {
  return orientation === "landscape" && !size.portraitOnly
    ? { width: size.height, height: size.width }
    : { width: size.width, height: size.height };
}

function getOrientedFolder(size, outputSize) {
  const dimensions = `${outputSize.width}x${outputSize.height}`;
  const sourceDimensions = `${size.width}x${size.height}`;

  return size.folder.includes(sourceDimensions)
    ? size.folder.replace(sourceDimensions, dimensions)
    : `${size.folder} - ${dimensions}`;
}

export function getOutputPath(size, fileName, outputSize = size) {
  const parts = ["PhotoResized", size.rootFolder, size.device];
  if (size.folder) parts.push(getOrientedFolder(size, outputSize));
  parts.push(fileName);
  return parts.join("/");
}

export function getCategory(size) {
  return size.category;
}

export function getDeviceName(size, outputSize = size) {
  const detail = size.variant || getOrientedFolder(size, outputSize);
  return detail ? `${size.device} · ${detail}` : size.device;
}

export function getCategories(sizes) {
  return [...new Set(sizes.map(getCategory))];
}

export function filterDeviceSizes(downloadTarget) {
  if (downloadTarget === "all") return DEVICE_SIZES;

  const platform = downloadTarget === "apple" ? "Apple" : "Android";
  return DEVICE_SIZES.filter((size) => size.platform === platform);
}
