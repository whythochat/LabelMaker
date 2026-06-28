/**
 * COCO class labels.
 *
 * IMPORTANT: the index order MUST match the label map your .tflite model was
 * trained/exported with. Two common conventions exist:
 *
 *  - 80-class COCO (the order below) — used by most YOLO / COCO-SSD exports.
 *  - 90-class "MobileNet SSD" map from the TF Object Detection API, which keeps
 *    several unused/placeholder ids (so a "cat" might be id 17, not 15).
 *
 * If your boxes show the wrong names, your label map is offset — swap this array
 * for the one bundled with your model. The detector reads `COCO_LABELS[classId]`.
 */
export const COCO_LABELS: string[] = [
  'person', 'bicycle', 'car', 'motorcycle', 'airplane',
  'bus', 'train', 'truck', 'boat', 'traffic light',
  'fire hydrant', 'stop sign', 'parking meter', 'bench', 'bird',
  'cat', 'dog', 'horse', 'sheep', 'cow',
  'elephant', 'bear', 'zebra', 'giraffe', 'backpack',
  'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee',
  'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat',
  'baseball glove', 'skateboard', 'surfboard', 'tennis racket', 'bottle',
  'wine glass', 'cup', 'fork', 'knife', 'spoon',
  'bowl', 'banana', 'apple', 'sandwich', 'orange',
  'broccoli', 'carrot', 'hot dog', 'pizza', 'donut',
  'cake', 'chair', 'couch', 'potted plant', 'bed',
  'dining table', 'toilet', 'tv', 'laptop', 'mouse',
  'remote', 'keyboard', 'cell phone', 'microwave', 'oven',
  'toaster', 'sink', 'refrigerator', 'book', 'clock',
  'vase', 'scissors', 'teddy bear', 'hair drier', 'toothbrush',
];

/**
 * 90-entry COCO label map used by the TF Object Detection API SSD-MobileNet /
 * EfficientDet-Lite TFLite exports. It keeps placeholder slots ("N/A") at the
 * ids COCO skips, so e.g. "stop sign" lands at index 12, not 11.
 */
export const COCO_LABELS_90: string[] = [
  'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat', 'traffic light',
  'fire hydrant', 'N/A', 'stop sign', 'parking meter', 'bench', 'bird', 'cat', 'dog', 'horse', 'sheep',
  'cow', 'elephant', 'bear', 'zebra', 'giraffe', 'N/A', 'backpack', 'umbrella', 'N/A', 'N/A',
  'handbag', 'tie', 'suitcase', 'frisbee', 'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat', 'baseball glove',
  'skateboard', 'surfboard', 'tennis racket', 'bottle', 'N/A', 'wine glass', 'cup', 'fork', 'knife', 'spoon',
  'bowl', 'banana', 'apple', 'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza', 'donut',
  'cake', 'chair', 'couch', 'potted plant', 'bed', 'N/A', 'dining table', 'N/A', 'N/A', 'toilet',
  'N/A', 'tv', 'laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'microwave', 'oven', 'toaster',
  'sink', 'refrigerator', 'N/A', 'book', 'clock', 'vase', 'scissors', 'teddy bear', 'hair drier', 'toothbrush',
];

export type LabelMap = 'coco80' | 'coco90';

/** Returns the label array for a given map name. */
export function labelsFor(map: LabelMap): string[] {
  return map === 'coco90' ? COCO_LABELS_90 : COCO_LABELS;
}

export function labelForClass(classId: number, labels: string[] = COCO_LABELS): string {
  return labels[classId] ?? `class_${classId}`;
}
