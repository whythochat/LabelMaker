# LabelMaker

A minimal **edge-AI camera app** for iOS and Android. It runs object detection
**fully on-device** over a live camera feed, draws bounding boxes + confidence
labels in real time, and **auto-saves snapshots** of the objects you care about —
organized into per-label folders.

No network. No API calls. Works offline.

- **Camera:** [react-native-vision-camera](https://github.com/mrousavy/react-native-vision-camera) (v4 frame processors)
- **Inference:** [react-native-fast-tflite](https://github.com/mrousavy/react-native-fast-tflite) with a quantized SSD / COCO-SSD model, GPU/NPU-delegated
- **Frame resize:** [vision-camera-resize-plugin](https://github.com/mrousavy/vision-camera-resize-plugin)
- **Storage:** `expo-file-system` (+ optional `expo-media-library`)
- **Runtime:** Expo SDK 53 (React Native 0.79, new architecture)

---

## Features

| Feature | Where |
| --- | --- |
| Live feed + real-time boxes/labels | `src/screens/CameraScreen.tsx`, `src/components/DetectionOverlay.tsx` |
| On-device inference (GPU/NPU delegate) | `src/detection/useObjectDetection.ts` |
| Confidence shown per label (`dog 94%`) | `DetectionOverlay.tsx` |
| Filter panel — searchable COCO classes + toggles | `src/screens/SettingsScreen.tsx` |
| Global confidence threshold slider (default 80%) | `SettingsScreen.tsx` |
| Auto-snap on armed label above threshold | `src/detection/useAutoSnap.ts` |
| Per-label 3s cooldown | `useAutoSnap.ts` (`COOLDOWN_SECONDS`) |
| Per-label folder organization | `src/utils/snapSaver.ts` |
| Persisted settings (offline) | `src/settings/SettingsContext.tsx` |
| **Models page** — browse/download models, see size + hardware feasibility + real benchmark | `src/screens/ModelsScreen.tsx`, `src/models/*` |

**Default behavior:** every class is *detected* and drawn, but **nothing is
saved** until you arm specific labels in the filter panel (the ⚙ button).
Armed labels show a green box; everything else shows yellow.

---

## Prerequisites

- Node 18+
- An Apple Silicon / Intel Mac with Xcode (for iOS) and/or Android Studio + SDK
- A **physical device** — the camera and the TFLite delegates don't work in
  simulators/emulators.

> ⚠️ This app uses native modules (Vision Camera, fast-tflite, worklets), so it
> **cannot run in Expo Go**. It uses a custom dev client via `expo prebuild`.

No model file needs to be bundled to build — you download one **inside the app**
from the Models page (below).

---

## 1. Get a model (in-app)

Launch the app and tap the **▣ Choose model** chip at the top. The **Models page**
shows:

- **Your device profile** — name, OS, RAM, free storage, and which accelerator
  the app will use (Apple Neural Engine via Core ML on iOS, GPU delegate on
  Android).
- **A catalog of small SSD-style detectors**, each with its **download size** and
  a **feasibility badge** (Smooth / Usable / Heavy / Tight-on-RAM) plus an
  estimated FPS for *your* hardware.
- **Download → Use** to make a model active, **Benchmark** to replace the estimate
  with a *real measured* ms/frame and FPS on this device, and **Delete** to free
  space.
- **"Add a model from a URL"** — paste any direct `.tflite` link (e.g. a Hugging
  Face `…/resolve/main/model.tflite` URL). This always works even if a catalog
  link has rotted.

Models are saved under `FileSystem.documentDirectory/models/` and the choice
persists across launches. Everything after download runs offline.

> The catalog assumes the **SSD 4-tensor** output signature (boxes, classes,
> scores, count) — the same one the detector parses. YOLO-style raw outputs need
> a custom decoder (not included). See `src/models/catalog.ts`.

> Prefer to bundle a model at build time instead? You still can — see
> [`assets/models/README.md`](assets/models/README.md).

---

## 2. Install & build

```bash
npm install

# Generate the native iOS/Android projects (needed for the native modules)
npx expo prebuild --clean
```

### Run on iOS

```bash
npx expo run:ios
```

(First build compiles native deps — a few minutes. Choose a connected device,
not a simulator.)

### Run on Android

```bash
npx expo run:android
```

After the first build you can iterate over the JS bundle with:

```bash
npm start          # expo start --dev-client
```

…then open the dev build on your device and reload.

---

## 3. How auto-snap works

1. Each camera frame is resized and run through the model on a worklet thread.
2. Detections above the **display threshold** (40%) are drawn as boxes.
3. For each detection whose label is **armed** *and* whose confidence ≥ the
   **auto-snap threshold** (slider, default 80%), the app captures a full-res
   JPEG via `Camera.takePhoto()`.
4. A **3-second per-label cooldown** prevents duplicate bursts of the same object.
5. The JPEG is filed by label and (if permitted) mirrored into your photo library.

---

## 4. Folder structure of saved snaps

On disk, inside the app sandbox (`FileSystem.documentDirectory`):

```
snaps/
├── cat/
│   ├── cat_1719580000000.jpg
│   └── cat_1719580500000.jpg
├── bottle/
│   └── bottle_1719581000000.jpg
└── dog/
    └── dog_1719581200000.jpg
```

Each armed label gets its own folder; filenames are `<label>_<epoch-ms>.jpg`.

If photo-library permission is granted, snaps are *also* added to albums named
`LabelMaker/<label>` so they're visible in the system Photos app.

---

## Project layout

```
App.tsx                         App shell + providers
index.ts                        Expo entry
app.json                        Expo config, permissions, native plugins
metro.config.js                 Adds .tflite to bundled asset extensions (optional bundling)
babel.config.js                 worklets-core + reanimated plugins
assets/models/                  → optional: bundle a .tflite at build time (see its README)
src/
├── constants/cocoLabels.ts     COCO label maps (80 + 90 class) + resolver
├── types.ts                    Detection type
├── settings/SettingsContext.tsx Armed labels + threshold, persisted
├── models/
│   ├── catalog.ts              Downloadable model list + custom-URL builder
│   ├── deviceCapability.ts     Device profile + feasibility heuristic
│   └── ModelContext.tsx        Download / benchmark / active-model state, persisted
├── detection/
│   ├── delegate.ts             Per-platform hardware delegate
│   ├── useObjectDetection.ts   Frame processor + inference + parsing
│   └── useAutoSnap.ts          Threshold + cooldown + capture
├── utils/snapSaver.ts          Per-label folder + media-library save
├── components/DetectionOverlay.tsx  Boxes + "label 94%" tags
└── screens/
    ├── CameraScreen.tsx        Permission/model gates, HUD, modals
    ├── DetectorView.tsx        Live camera + detection (mounted when a model is active)
    ├── ModelsScreen.tsx        Model catalog, device feasibility, download, benchmark
    └── SettingsScreen.tsx      Searchable filter panel + slider
```

---

## Permissions

- **Camera** — requested on launch; a graceful gate screen (with an "Open
  Settings" shortcut) is shown if denied.
- **Photo library (add)** — requested on launch; optional. Without it, snaps
  still save to the app's `snaps/` folder.

Permission strings are declared in `app.json` (iOS `infoPlist`, Android
`permissions`) and via the Vision Camera / media-library config plugins.

---

## Tuning

| What | Where | Default |
| --- | --- | --- |
| Auto-snap threshold | filter panel slider | 0.80 |
| Display threshold (min box) | `DISPLAY_THRESHOLD` in `SettingsContext.tsx` | 0.40 |
| Cooldown per label | `COOLDOWN_SECONDS` in `SettingsContext.tsx` | 3s |
| Model + input size | picked per-model in the Models page / `src/models/catalog.ts` | — |
| Hardware delegate | `DELEGATE` in `detection/delegate.ts` | core-ml / android-gpu |
| Model catalog & feasibility tiers | `src/models/catalog.ts`, `deviceCapability.ts` | — |

---

## Troubleshooting

- **"No model loaded" on first launch** → expected; open the Models page and
  download one.
- **Download fails / "file too small"** → that catalog URL has likely rotted;
  use the model's source-page link or paste a direct `.tflite` URL.
- **Boxes with wrong names** → label-map mismatch; set the model's `labelMap`
  (`coco80` vs `coco90`) in `src/models/catalog.ts`.
- **No boxes at all** → wrong input size or non-SSD output format. Check the
  model's `inputSize` and that it uses the 4-tensor SSD signature.
- **Benchmark fails** → usually a wrong input size/dtype for that model.
- **Delegate warnings in logs** → harmless; fast-tflite falls back to CPU.
- **Crash on Expo Go** → expected; use the dev client (`expo run:ios/android`).
