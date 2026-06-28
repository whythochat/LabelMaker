import { useCallback, useEffect, useRef } from 'react';
import type { Camera } from 'react-native-vision-camera';

import { COOLDOWN_SECONDS, useSettings } from '../settings/SettingsContext';
import { saveSnap } from '../utils/snapSaver';
import type { Detection } from '../types';

interface Options {
  cameraRef: React.RefObject<Camera | null>;
  detections: Detection[];
  onSnap?: (label: string, uri: string) => void;
}

/**
 * Watches detections and auto-captures a JPEG when an *armed* label clears the
 * confidence threshold. Enforces a per-label cooldown so a stationary object
 * doesn't produce hundreds of near-duplicate frames.
 */
export function useAutoSnap({ cameraRef, detections, onSnap }: Options) {
  const { isEnabled, threshold } = useSettings();

  // label -> last snap timestamp (ms). Refs so cooldown survives re-renders.
  const lastSnapAt = useRef<Map<string, number>>(new Map());
  // Guards against overlapping takePhoto() calls.
  const capturing = useRef(false);

  // Keep latest settings in refs so the effect can read them without re-subscribing.
  const isEnabledRef = useRef(isEnabled);
  const thresholdRef = useRef(threshold);
  isEnabledRef.current = isEnabled;
  thresholdRef.current = threshold;

  const evaluate = useCallback(
    async (current: Detection[]) => {
      if (capturing.current) return;

      const now = Date.now();
      const cooldownMs = COOLDOWN_SECONDS * 1000;

      // Pick the best qualifying detection this frame (highest confidence).
      let candidate: Detection | undefined;
      for (const d of current) {
        if (!isEnabledRef.current(d.label)) continue;
        if (d.confidence < thresholdRef.current) continue;
        const last = lastSnapAt.current.get(d.label) ?? 0;
        if (now - last < cooldownMs) continue;
        if (!candidate || d.confidence > candidate.confidence) candidate = d;
      }

      if (!candidate) return;
      const camera = cameraRef.current;
      if (!camera) return;

      // Reserve the cooldown slot up-front so concurrent frames don't double-fire.
      lastSnapAt.current.set(candidate.label, now);
      capturing.current = true;
      try {
        const photo = await camera.takePhoto({ enableShutterSound: false });
        const result = await saveSnap(photo.path, candidate.label);
        onSnap?.(candidate.label, result.uri);
      } catch (e) {
        // On failure, allow an immediate retry by clearing the reserved slot.
        lastSnapAt.current.delete(candidate.label);
        console.warn('Auto-snap failed', e);
      } finally {
        capturing.current = false;
      }
    },
    [cameraRef, onSnap],
  );

  useEffect(() => {
    if (detections.length > 0) {
      void evaluate(detections);
    }
  }, [detections, evaluate]);
}
