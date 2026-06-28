import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Detection } from '../types';
import { useSettings } from '../settings/SettingsContext';

interface Props {
  detections: Detection[];
  /** Pixel size of the camera view, used to scale normalized boxes. */
  width: number;
  height: number;
}

/**
 * Renders bounding boxes + "label conf%" tags over the live camera feed.
 * Boxes for labels the user has armed for auto-snap are highlighted.
 */
function DetectionOverlay({ detections, width, height }: Props) {
  const { isEnabled } = useSettings();

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {detections.map((d, i) => {
        const armed = isEnabled(d.label);
        const left = d.x * width;
        const top = d.y * height;
        const boxW = d.width * width;
        const boxH = d.height * height;
        const color = armed ? '#22d3a7' : '#facc15';

        return (
          <View key={`${d.label}-${i}`} style={[styles.box, { left, top, width: boxW, height: boxH, borderColor: color }]}>
            <View style={[styles.tag, { backgroundColor: color }]}>
              <Text style={styles.tagText} numberOfLines={1}>
                {d.label} {Math.round(d.confidence * 100)}%
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 6,
  },
  tag: {
    position: 'absolute',
    top: -22,
    left: -2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    maxWidth: 200,
  },
  tagText: {
    color: '#0b0f1a',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default React.memo(DetectionOverlay);
