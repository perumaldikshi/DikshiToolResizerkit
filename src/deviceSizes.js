export const DEVICE_SIZES = [
  { platform: "iOS", rootFolder: "iPhone", device: "iPhone", folder: "6.7-inch", width: 1290, height: 2796 },
  { platform: "iOS", rootFolder: "iPhone", device: "iPhone", folder: "6.5-inch", width: 1242, height: 2688 },
  { platform: "iOS", rootFolder: "iPhone", device: "iPhone", folder: "5.5-inch", width: 1242, height: 2208 },
  { platform: "iOS", rootFolder: "iPhone", device: "iPad", folder: "13-inch", width: 2064, height: 2752 },
  { platform: "iOS", rootFolder: "iPhone", device: "iPad", folder: "12.9-inch", width: 2048, height: 2732 },
  { platform: "iOS", rootFolder: "iPhone", device: "iPad", folder: "11-inch", width: 1668, height: 2388 },
  { platform: "Android", rootFolder: "Android", device: "Phone", folder: "", width: 1080, height: 1920 },
  { platform: "Android", rootFolder: "Android", device: "Tablet", folder: "7-inch", width: 1200, height: 1920 },
  { platform: "Android", rootFolder: "Android", device: "Tablet", folder: "10-inch", width: 1600, height: 2560 }
];

export function orientedSize(size, orientation) {
  return orientation === "landscape"
    ? { width: size.height, height: size.width }
    : { width: size.width, height: size.height };
}

export function getOutputPath(size, fileName) {
  const parts = ["PhotoResized", size.rootFolder, size.device];
  if (size.folder) parts.push(size.folder);
  parts.push(fileName);
  return parts.join("/");
}

export function getCategory(size) {
  if (size.platform === "Android") {
    return size.device === "Phone" ? "Android Phone" : "Android Tablet";
  }

  return size.device === "iPhone" ? "iPhone" : "iPad";
}

export function filterDeviceSizes(downloadTarget) {
  if (downloadTarget === "all") {
    return DEVICE_SIZES;
  }

  if (downloadTarget === "ios") {
    return DEVICE_SIZES.filter((size) => size.platform === "iOS");
  }

  return DEVICE_SIZES.filter((size) => size.platform === "Android");
}
