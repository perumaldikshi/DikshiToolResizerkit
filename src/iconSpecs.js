export const PLATFORMS = ["Apple", "Android", "Web / PWA"];

export const APPLE_ICON_SIZE = 1024;
export const WATCH_ICON_COMPOSER_SIZE = 1088;

// Complete iOS and iPadOS "All Sizes" asset catalog slots. Filenames stay
// unique even when two slots share the same pixel dimensions.
export const IOS_IPADOS_ICON_SPECS = [
  { name: "Icon-iPhone-20@2x.png", idiom: "iphone", size: "20x20", scale: "2x", pixels: 40 },
  { name: "Icon-iPhone-20@3x.png", idiom: "iphone", size: "20x20", scale: "3x", pixels: 60 },
  { name: "Icon-iPhone-29@2x.png", idiom: "iphone", size: "29x29", scale: "2x", pixels: 58 },
  { name: "Icon-iPhone-29@3x.png", idiom: "iphone", size: "29x29", scale: "3x", pixels: 87 },
  { name: "Icon-iPhone-40@2x.png", idiom: "iphone", size: "40x40", scale: "2x", pixels: 80 },
  { name: "Icon-iPhone-40@3x.png", idiom: "iphone", size: "40x40", scale: "3x", pixels: 120 },
  { name: "Icon-iPhone-60@2x.png", idiom: "iphone", size: "60x60", scale: "2x", pixels: 120 },
  { name: "Icon-iPhone-60@3x.png", idiom: "iphone", size: "60x60", scale: "3x", pixels: 180 },
  { name: "Icon-iPad-20@1x.png", idiom: "ipad", size: "20x20", scale: "1x", pixels: 20 },
  { name: "Icon-iPad-20@2x.png", idiom: "ipad", size: "20x20", scale: "2x", pixels: 40 },
  { name: "Icon-iPad-29@1x.png", idiom: "ipad", size: "29x29", scale: "1x", pixels: 29 },
  { name: "Icon-iPad-29@2x.png", idiom: "ipad", size: "29x29", scale: "2x", pixels: 58 },
  { name: "Icon-iPad-40@1x.png", idiom: "ipad", size: "40x40", scale: "1x", pixels: 40 },
  { name: "Icon-iPad-40@2x.png", idiom: "ipad", size: "40x40", scale: "2x", pixels: 80 },
  { name: "Icon-iPad-76@1x.png", idiom: "ipad", size: "76x76", scale: "1x", pixels: 76 },
  { name: "Icon-iPad-76@2x.png", idiom: "ipad", size: "76x76", scale: "2x", pixels: 152 },
  { name: "Icon-iPad-83.5@2x.png", idiom: "ipad", size: "83.5x83.5", scale: "2x", pixels: 167 },
  { name: "Icon-AppStore-1024.png", idiom: "ios-marketing", size: "1024x1024", scale: "1x", pixels: 1024 }
];

export const MACOS_ICON_SPECS = [
  { name: "icon_16x16.png", size: 16, scale: "1x", pixels: 16 },
  { name: "icon_16x16@2x.png", size: 16, scale: "2x", pixels: 32 },
  { name: "icon_32x32.png", size: 32, scale: "1x", pixels: 32 },
  { name: "icon_32x32@2x.png", size: 32, scale: "2x", pixels: 64 },
  { name: "icon_128x128.png", size: 128, scale: "1x", pixels: 128 },
  { name: "icon_128x128@2x.png", size: 128, scale: "2x", pixels: 256 },
  { name: "icon_256x256.png", size: 256, scale: "1x", pixels: 256 },
  { name: "icon_256x256@2x.png", size: 256, scale: "2x", pixels: 512 },
  { name: "icon_512x512.png", size: 512, scale: "1x", pixels: 512 },
  { name: "icon_512x512@2x.png", size: 512, scale: "2x", pixels: 1024 }
];

// Legacy launcher icons remain as fallbacks for devices below Android 8.
export const ANDROID_LEGACY_SPECS = [
  ["mipmap-mdpi", 48],
  ["mipmap-hdpi", 72],
  ["mipmap-xhdpi", 96],
  ["mipmap-xxhdpi", 144],
  ["mipmap-xxxhdpi", 192]
];

// Adaptive icon layers are 108dp at each Android density.
export const ANDROID_ADAPTIVE_SPECS = [
  ["mipmap-mdpi", 108],
  ["mipmap-hdpi", 162],
  ["mipmap-xhdpi", 216],
  ["mipmap-xxhdpi", 324],
  ["mipmap-xxxhdpi", 432]
];

export const GOOGLE_PLAY_ICON_SIZE = 512;
export const GOOGLE_PLAY_MAX_BYTES = 1024 * 1024;

// iOS/iPadOS catalog + macOS catalog + watchOS single-size catalog +
// Icon Composer artwork/readme + Apple readme.
export const APPLE_EXPORT_FILE_COUNT =
  IOS_IPADOS_ICON_SPECS.length + 1 +
  MACOS_ICON_SPECS.length + 1 +
  2 +
  3 +
  1;
export const ANDROID_EXPORT_FILE_COUNT =
  ANDROID_LEGACY_SPECS.length * 2 +
  ANDROID_ADAPTIVE_SPECS.length * 2 +
  6;

export const WEB_ICON_SPECS = [
  ["favicon-16x16.png", 16],
  ["favicon-32x32.png", 32],
  ["apple-touch-icon.png", 180],
  ["icon-192.png", 192],
  ["icon-512.png", 512]
];

export const WEB_EXPORT_FILE_COUNT = WEB_ICON_SPECS.length + 1;

export const COMMON_EXPORT_FILE_COUNT = 2;
