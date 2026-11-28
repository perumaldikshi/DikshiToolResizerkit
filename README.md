# Dikshi Tool Resizer Kit

Browser-based screenshot resizer and all-device app icon generator. Image processing and ZIP creation happen locally in the browser.

## App icon studio

The icon generator provides a MakeAppIcon-style workflow with an original interface:

- Drag-and-drop or browse for PNG, JPG, or WebP artwork up to 20 MB.
- Live Apple, Android, and Watch previews.
- Crop/fit mode, background color, padding, zoom, and X/Y position controls.
- Apple, Android, and Web/PWA targets can be selected independently.
- One-click organized ZIP download with progress and validation.

Selecting every target creates 70 validated files, including the normalized source icon and a machine-readable package manifest.

### Apple output

```text
AppIcons/Apple/
  iOS-iPadOS/Assets.xcassets/AppIcon.appiconset/
    18 iPhone, iPad, and App Store PNG slots
    Contents.json
  macOS/Assets.xcassets/AppIcon.appiconset/
    10 required bitmap slots from 16px to 1024px
    Contents.json
  watchOS/Assets.xcassets/AppIcon.appiconset/
    AppIcon-Watch-1024.png
    Contents.json
  IconComposer-Artwork/
    Shared-1024.png
    Watch-1088.png
    README.txt
  README.txt
```

The ZIP includes ready-to-copy Xcode asset catalogs, a 1024 x 1024 shared Apple source, and a 1088 x 1088 Apple Watch Icon Composer artwork source. A real layered `.icon` document must be saved using Apple's Icon Composer on macOS.

### Android output

```text
AppIcons/Android/
  app/src/main/res/
    drawable/ic_launcher_background.xml
    mipmap-anydpi-v26/
      ic_launcher.xml
      ic_launcher_round.xml
    mipmap-mdpi/ through mipmap-xxxhdpi/
      ic_launcher.png
      ic_launcher_round.png
      ic_launcher_foreground.png
      ic_launcher_monochrome.png
  AndroidManifest-snippet.xml
  google-play-icon-512.png
  README.txt
```

Adaptive foreground and monochrome layers use the standard 108dp canvas. Their artwork padding follows the editor value, so the preview and downloaded resources stay visually consistent. Legacy launcher PNGs are included as compatibility fallbacks. The 512 x 512 Google Play icon is checked against the 1 MB limit.

### Web/PWA output

```text
AppIcons/Web/
  favicon-16x16.png
  favicon-32x32.png
  apple-touch-icon.png
  icon-192.png
  icon-512.png
  manifest.webmanifest
```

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
