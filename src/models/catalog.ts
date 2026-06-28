import type { LabelMap } from '../constants/cocoLabels';

/** Postprocess signature the on-device parser understands. */
export type OutputFormat = 'ssd'; // 4-tensor [boxes, classes, scores, count]

export type ComputeTier = 'light' | 'medium' | 'heavy';

export interface ModelEntry {
  id: string;
  name: string;
  /** Where it comes from, shown on the card (e.g. "Hugging Face"). */
  source: string;
  /** Human-browsable page for the model. */
  pageUrl: string;
  /** Direct download URL for the raw .tflite file. */
  url: string;
  /** Approximate download size in MB (real size is read after download). */
  sizeMB: number;
  /** Square input resolution the model expects. */
  inputSize: number;
  quantization: 'int8' | 'float16' | 'float32';
  labelMap: LabelMap;
  outputFormat: OutputFormat;
  /** Rough RAM the model wants to run comfortably. Used for feasibility. */
  ramRecommendedMB: number;
  computeTier: ComputeTier;
  description: string;
  /** True once we've confirmed the URL serves a usable .tflite. */
  verified: boolean;
  custom?: boolean;
}

/**
 * Curated starter catalog. All entries use the SSD 4-tensor postprocess that the
 * detector parses, so any of them works once downloaded.
 *
 * NOTE: hosted model URLs rot. These are best-effort starting points marked
 * `verified: false`. The Models screen also has a "paste a direct URL" field —
 * that path always works with any direct .tflite link (e.g. a Hugging Face
 * "resolve/main/model.tflite" URL).
 */
export const MODEL_CATALOG: ModelEntry[] = [
  {
    id: 'ssd-mobilenet-v1-quant',
    name: 'SSD MobileNet V1 (int8)',
    source: 'Hugging Face',
    pageUrl: 'https://huggingface.co/models?search=ssd%20mobilenet%20tflite',
    url: 'https://huggingface.co/qualcomm/SSD-MobileNet-V1/resolve/main/ssd_mobilenet_v1.tflite',
    sizeMB: 6.9,
    inputSize: 300,
    quantization: 'int8',
    labelMap: 'coco90',
    outputFormat: 'ssd',
    ramRecommendedMB: 1200,
    computeTier: 'light',
    description: 'Smallest & fastest. Great on older phones; lower accuracy on small objects.',
    verified: false,
  },
  {
    id: 'efficientdet-lite0',
    name: 'EfficientDet-Lite0 (int8)',
    source: 'Kaggle Models (TF Hub)',
    pageUrl: 'https://www.kaggle.com/models/tensorflow/efficientdet/tfLite',
    url: 'https://storage.googleapis.com/download.tensorflow.org/models/tflite/task_library/object_detection/android/lite-model_efficientdet_lite0_detection_metadata_1.tflite',
    sizeMB: 4.4,
    inputSize: 320,
    quantization: 'int8',
    labelMap: 'coco90',
    outputFormat: 'ssd',
    ramRecommendedMB: 1500,
    computeTier: 'light',
    description: 'Better accuracy than SSD-V1 at similar speed. A good default.',
    verified: false,
  },
  {
    id: 'efficientdet-lite1',
    name: 'EfficientDet-Lite1 (int8)',
    source: 'Kaggle Models (TF Hub)',
    pageUrl: 'https://www.kaggle.com/models/tensorflow/efficientdet/tfLite',
    url: 'https://storage.googleapis.com/download.tensorflow.org/models/tflite/task_library/object_detection/android/lite-model_efficientdet_lite1_detection_metadata_1.tflite',
    sizeMB: 5.8,
    inputSize: 384,
    quantization: 'int8',
    labelMap: 'coco90',
    outputFormat: 'ssd',
    ramRecommendedMB: 2200,
    computeTier: 'medium',
    description: 'Higher accuracy, larger input. Smooth on recent mid/high-end phones.',
    verified: false,
  },
  {
    id: 'efficientdet-lite2',
    name: 'EfficientDet-Lite2 (int8)',
    source: 'Kaggle Models (TF Hub)',
    pageUrl: 'https://www.kaggle.com/models/tensorflow/efficientdet/tfLite',
    url: 'https://storage.googleapis.com/download.tensorflow.org/models/tflite/task_library/object_detection/android/lite-model_efficientdet_lite2_detection_metadata_1.tflite',
    sizeMB: 7.2,
    inputSize: 448,
    quantization: 'int8',
    labelMap: 'coco90',
    outputFormat: 'ssd',
    ramRecommendedMB: 3000,
    computeTier: 'heavy',
    description: 'Best accuracy here, heaviest. Needs a recent flagship for real-time.',
    verified: false,
  },
];

/** Defaults applied to a user-pasted custom URL. */
export function makeCustomEntry(params: {
  name: string;
  url: string;
  inputSize: number;
}): ModelEntry {
  return {
    id: `custom-${Date.now()}`,
    name: params.name.trim() || 'Custom model',
    source: 'Custom URL',
    pageUrl: params.url,
    url: params.url.trim(),
    sizeMB: 0,
    inputSize: params.inputSize,
    quantization: 'int8',
    labelMap: 'coco90',
    outputFormat: 'ssd',
    ramRecommendedMB: 2000,
    computeTier: 'medium',
    description: 'Custom model from a direct .tflite URL (assumes SSD 4-tensor output).',
    verified: false,
    custom: true,
  };
}
