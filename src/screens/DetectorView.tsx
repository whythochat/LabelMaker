import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Camera, type CameraDevice } from 'react-native-vision-camera';

import DetectionOverlay from '../components/DetectionOverlay';
import { useAutoSnap } from '../detection/useAutoSnap';
import { useObjectDetection } from '../detection/useObjectDetection';
import type { ActiveModel } from '../models/ModelContext';

interface Props {
  model: ActiveModel;
  device: CameraDevice;
  isActive: boolean;
  viewSize: { width: number; height: number };
  onSnap: (label: string) => void;
}

/**
 * The live camera + detection surface. Mounted only when a downloaded model is
 * active, so the TFLite hook always has a valid source. Re-key on model.id to
 * force a clean reload when the user switches models.
 */
export default function DetectorView({ model, device, isActive, viewSize, onSnap }: Props) {
  const cameraRef = useRef<Camera>(null);
  const { frameProcessor, detections, status } = useObjectDetection(model);

  useAutoSnap({ cameraRef, detections, onSnap });

  return (
    <>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isActive}
        frameProcessor={frameProcessor}
        photo
        enableZoomGesture
      />

      {viewSize.width > 0 && (
        <DetectionOverlay
          detections={detections}
          width={viewSize.width}
          height={viewSize.height}
        />
      )}

      <View style={styles.statusPill} pointerEvents="none">
        {status === 'loaded' ? (
          <Text style={styles.statusText}>
            ● {detections.length} object{detections.length === 1 ? '' : 's'}
          </Text>
        ) : status === 'loading' ? (
          <Text style={styles.statusText}>Loading {model.name}…</Text>
        ) : (
          <Text style={[styles.statusText, { color: '#f87171' }]}>
            Model failed to load
          </Text>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  statusPill: {
    position: 'absolute',
    top: 52,
    alignSelf: 'center',
    backgroundColor: 'rgba(11,15,26,0.7)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusText: { color: '#22d3a7', fontSize: 13, fontWeight: '600' },
});
