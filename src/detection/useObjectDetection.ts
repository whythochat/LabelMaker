import { useCallback, useState } from 'react';
import { useFrameProcessor, type Frame } from 'react-native-vision-camera';
import { useTensorflowModel } from 'react-native-fast-tflite';
import { useResizePlugin } from 'vision-camera-resize-plugin';
import { Worklets } from 'react-native-worklets-core';

import { DISPLAY_THRESHOLD } from '../settings/SettingsContext';
import { DELEGATE } from './delegate';
import type { ActiveModel } from '../models/ModelContext';
import type { Detection } from '../types';

/**
 * Loads the given (already-downloaded) TFLite model with the hardware delegate
 * and returns a Vision Camera frame processor plus the latest detections.
 *
 * This hook assumes a valid, downloaded model — mount the component that calls
 * it only when `model` exists (see DetectorView), so the hook order stays stable.
 *
 * Resize, inference and parsing run on the worklet thread; only the small parsed
 * result array crosses back to the JS thread each frame.
 */
export function useObjectDetection(model: ActiveModel) {
  const [detections, setDetections] = useState<Detection[]>([]);

  const plugin = useTensorflowModel({ url: model.fileUri }, DELEGATE);
  const { resize } = useResizePlugin();

  const updateDetections = Worklets.createRunOnJS((next: Detection[]) => {
    setDetections(next);
  });

  const tflite = plugin.state === 'loaded' ? plugin.model : undefined;
  const inputSize = model.inputSize;
  const labels = model.labels;

  const frameProcessor = useFrameProcessor(
    (frame: Frame) => {
      'worklet';
      if (tflite == null) return;

      // Resize to the model input tensor: uint8 RGB [1, S, S, 3] for quantized SSD.
      const resized = resize(frame, {
        scale: { width: inputSize, height: inputSize },
        pixelFormat: 'rgb',
        dataType: 'uint8',
      });

      const outputs = tflite.runSync([resized]);

      // SSD 4-tensor convention:
      //   outputs[0] = boxes   [N*4] (ymin, xmin, ymax, xmax), normalized 0..1
      //   outputs[1] = classes [N]
      //   outputs[2] = scores  [N]
      //   outputs[3] = count   [1]
      const boxes = outputs[0];
      const classes = outputs[1];
      const scores = outputs[2];
      const count = Math.min(Number(outputs[3]?.[0] ?? scores.length), scores.length);

      const found: Detection[] = [];
      for (let i = 0; i < count; i++) {
        const confidence = Number(scores[i]);
        if (confidence < DISPLAY_THRESHOLD) continue;

        const ymin = Number(boxes[i * 4 + 0]);
        const xmin = Number(boxes[i * 4 + 1]);
        const ymax = Number(boxes[i * 4 + 2]);
        const xmax = Number(boxes[i * 4 + 3]);
        const classId = Math.round(Number(classes[i]));

        found.push({
          label: labels[classId] ?? `class_${classId}`,
          classId,
          confidence,
          x: Math.max(0, xmin),
          y: Math.max(0, ymin),
          width: Math.min(1, xmax) - Math.max(0, xmin),
          height: Math.min(1, ymax) - Math.max(0, ymin),
        });
      }

      updateDetections(found);
    },
    [tflite, resize, updateDetections, inputSize, labels],
  );

  const status: 'loading' | 'loaded' | 'error' =
    plugin.state === 'loaded' ? 'loaded' : plugin.state === 'error' ? 'error' : 'loading';

  const reset = useCallback(() => setDetections([]), []);

  return {
    frameProcessor,
    detections,
    status,
    error: plugin.state === 'error' ? plugin.error : undefined,
    reset,
  } as const;
}
