# Dikshi Tool Resizer Kit

Browser-based screenshot resizer and all-device app icon generator. Image processing and ZIP creation happen locally in the browser.

## App icon studio

The icon generator provides a MakeAppIcon-style workflow with an original interface:

- Drag-and-drop or browse for PNG, JPG, or WebP artwork up to 20 MB.
- Live Apple, Android, and Watch previews.
- Crop/fit mode, background color, padding, zoom, and X/Y position controls.
- Apple and Android targets can be selected independently.
- One-click device-folder ZIP download with progress and validation.

Selecting every target creates 80 validated files using the same folder layout and filenames as the supplied reference package.

### Device-folder output

```text
apple-devices/
  AppIcon.appiconset/
    Contents.json
    icon-ios-20x20@2x.png
    icon-ios-1024x1024.png
    icon-mac-512x512@2x.png
    icon-watchos-129x129@2x.png
    ...all iOS, macOS, and watchOS files
  Messages Icon.stickersiconset/
    Contents.json
    icon-iphone-60x45@3x.png
    icon-ios-1024x768.png
    ...all iMessage sticker icon files
android/
  drawable/ic_launcher_background.xml
  mipmap-anydpi-v26/ic_launcher.xml
  mipmap-anydpi-v26/ic_launcher_round.xml
  mipmap-mdpi/
    ic_launcher.png
    ic_launcher_foreground.png
    ic_launcher_round.png
  ...hdpi, xhdpi, xxhdpi, and xxxhdpi folders
  playstore-icon.png
```

The ZIP has `apple-devices` and `android` at its root. Apple files are already grouped into Xcode asset-catalog folders, and Android files are grouped by resource density.

Apple output contains 59 PNG files and two `Contents.json` files covering iOS, macOS, watchOS, and Messages sticker icons.

Android output contains legacy, round, and adaptive foreground icons for all five density folders, two adaptive icon XML files, a background drawable, and a 512 x 512 Play Store icon checked against the 1 MB limit.

Before download, the generator checks every PNG signature and exact pixel dimension, parses all generated JSON and XML, verifies the final file count, and rejects files outside the expected Apple and Android roots.

## Apple App Store screenshot presets

The screenshot resizer supports the current App Store Connect groups:

- iPhone with Dynamic Island (medium display): 1179 x 2556, 1206 x 2622
- iPhone Duo: 1398 x 2034 outer display, 2007 x 2853 inner display
- iPad 13-inch display: 2048 x 2732, 2064 x 2752
- Apple Watch: 422 x 514, 410 x 502, 416 x 496, 396 x 484, 368 x 448, 312 x 390

Portrait and landscape outputs are supported for iPhone and iPad. Apple Watch exports remain portrait-only. The screenshot engine uses exact integer dimensions, precise center-crop geometry, staged high-quality downscaling, and maximum-quality JPEG encoding within the 5 MB output limit.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
```
