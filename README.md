# Dikshi Tool Resizer Kit

Browser-based screenshot resizer and all-device app icon generator. Image processing and ZIP creation happen locally in the browser.

## App icon studio

The icon generator provides a MakeAppIcon-style workflow with an original interface:

- Drag-and-drop or browse for PNG, JPG, or WebP artwork up to 20 MB.
- Live Apple, Android, and Watch previews.
- Crop/fit mode, background color, padding, zoom, and X/Y position controls.
- Apple and Android targets can be selected independently.
- One-click single-folder ZIP download with progress and validation.

Selecting every target creates 64 validated files, including the normalized source icon and a machine-readable package manifest.

### Single-folder output

```text
AppIcons/
  apple-ios-Icon-iPhone-60@3x.png
  apple-ios-Icon-iPad-83.5@2x.png
  apple-ios-Icon-AppStore-1024.png
  apple-ios-Contents.json
  apple-macos-icon_16x16.png
  apple-macos-icon_512x512@2x.png
  apple-macos-Contents.json
  apple-watchos-AppIcon-1024.png
  apple-watchos-Contents.json
  apple-iconcomposer-Shared-1024.png
  apple-iconcomposer-Watch-1088.png
  android-mipmap-mdpi-ic_launcher.png
  android-mipmap-xxxhdpi-ic_launcher_foreground.png
  android-mipmap-anydpi-v26-ic_launcher.xml
  android-google-play-icon-512.png
  source-icon-1024.png
  package-manifest.json
  ...all remaining files at this same level
```

The ZIP contains only one `AppIcons` folder. It has no Apple, Android, Web, device, density, or asset-catalog subfolders. Platform and destination information is included in each unique filename.

Apple files include all iPhone, iPad, macOS, watchOS, and Icon Composer artwork sizes. A real layered `.icon` document must be saved using Apple's Icon Composer on macOS.

Android files include the destination density in the filename. Adaptive foreground, monochrome, standard, and round launcher files are included. The 512 x 512 Google Play icon is checked against the 1 MB limit.

Before download, the generator checks every PNG signature and exact pixel dimension, parses all generated JSON and XML, verifies the final file count, and writes the result to `AppIcons/package-manifest.json`.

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
