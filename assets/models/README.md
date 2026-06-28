# Models folder (optional)

**You don't need to put anything here.** LabelMaker downloads detection models
**inside the app** from the Models page (tap **▣ Choose model** at the top of the
camera screen), which also shows each model's size and how well your device can
run it. Downloaded models live in `FileSystem.documentDirectory/models/`, not in
this folder.

This folder only matters if you'd rather **bundle a model at build time** (e.g.
to ship the app preloaded, fully offline from first launch).

## What kind of model?

A detector with the standard **SSD 4-output TFLite signature** — the same format
the in-app catalog uses and the only format the parser understands:

| Output | Shape    | Meaning                                   |
| ------ | -------- | ----------------------------------------- |
| 0      | `[N, 4]` | boxes `(ymin, xmin, ymax, xmax)`, 0..1    |
| 1      | `[N]`    | class indices                             |
| 2      | `[N]`    | confidence scores 0..1                    |
| 3      | `[1]`    | number of valid detections                |

Good choices: **SSD MobileNet V1/V2 (quantized)**, **EfficientDet-Lite0–2**.
YOLO-style raw outputs need a custom decoder (not included).

## How to bundle one at build time

1. Drop your file here, e.g. `assets/models/detector.tflite` (Metro is already
   configured to bundle `.tflite` — see `metro.config.js`).
2. Register it as a model the app can use. The cleanest way is to add a small
   bundled-model path that calls fast-tflite with `require('...')` instead of a
   downloaded file URI. The download/active-model plumbing lives in
   [`src/models/ModelContext.tsx`](../../src/models/ModelContext.tsx) and the
   inference hook in
   [`src/detection/useObjectDetection.ts`](../../src/detection/useObjectDetection.ts)
   (swap `useTensorflowModel({ url })` for `useTensorflowModel(require(...))`).
3. Make sure the model's **input size** and **label map** (`coco80` vs `coco90`)
   match — set them where you register the model (see `src/models/catalog.ts`
   for the metadata shape).

## Sanity checks

- Boxes appear but names are wrong → **label map** offset (try `coco90`).
- No boxes ever → wrong **input size** or **output ordering / dtype**.
