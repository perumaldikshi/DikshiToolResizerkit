export const PLATFORMS = ["iPhone", "iPad", "macOS", "watchOS", "Android"];

/*
  Any Apple platform selection exports this same complete flat icon set:
  16.png, 20.png, ... 1024.png + Contents.json
*/
export const IOS_ALL_PIXEL_SIZES = [
  16, 20, 29, 32, 40, 50, 57, 58, 60, 64, 72,
  76, 80, 87, 100, 114, 120, 128, 144, 152, 167,
  180, 256, 512, 1024
];

export const ANDROID_SPECS = [
  ["mipmap-mdpi", 48],
  ["mipmap-hdpi", 72],
  ["mipmap-xhdpi", 96],
  ["mipmap-xxhdpi", 144],
  ["mipmap-xxxhdpi", 192]
];