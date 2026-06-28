import * as MediaLibrary from 'expo-media-library';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCameraDevice, useCameraPermission } from 'react-native-vision-camera';

import { useModels } from '../models/ModelContext';
import DetectorView from './DetectorView';
import ModelsScreen from './ModelsScreen';
import SettingsScreen from './SettingsScreen';

interface Toast {
  label: string;
  at: number;
}

export default function CameraScreen() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const { activeModel, ready } = useModels();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [viewSize, setViewSize] = useState({ width: 0, height: 0 });
  const [toast, setToast] = useState<Toast | null>(null);

  const handleSnap = useCallback((label: string) => {
    setToast({ label, at: Date.now() });
  }, []);

  // Request camera + media library permission once on mount.
  useEffect(() => {
    if (!hasPermission) requestPermission();
    MediaLibrary.requestPermissionsAsync().catch(() => {});
  }, [hasPermission, requestPermission]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setViewSize({ width, height });
  };

  // ---- Gates ----
  if (!hasPermission) {
    return (
      <Centered>
        <Text style={styles.gateTitle}>Camera access needed</Text>
        <Text style={styles.gateBody}>
          LabelMaker runs object detection entirely on-device. It needs the camera to see.
        </Text>
        <Pressable style={styles.gateBtn} onPress={requestPermission}>
          <Text style={styles.gateBtnText}>Grant access</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openSettings()}>
          <Text style={styles.gateLink}>Open Settings</Text>
        </Pressable>
      </Centered>
    );
  }

  if (device == null) {
    return (
      <Centered>
        <ActivityIndicator color="#22d3a7" />
        <Text style={styles.gateBody}>No camera device available.</Text>
      </Centered>
    );
  }

  return (
    <View style={styles.root} onLayout={onLayout}>
      {activeModel ? (
        <DetectorView
          key={activeModel.id}
          model={activeModel}
          device={device}
          isActive={!settingsOpen && !modelsOpen}
          viewSize={viewSize}
          onSnap={handleSnap}
        />
      ) : (
        <Centered>
          <Text style={styles.gateTitle}>No model loaded</Text>
          <Text style={styles.gateBody}>
            {ready
              ? 'Download an on-device detection model to start. The Models page shows size and how well your hardware can run each one.'
              : 'Preparing…'}
          </Text>
          {ready && (
            <Pressable style={styles.gateBtn} onPress={() => setModelsOpen(true)}>
              <Text style={styles.gateBtnText}>Browse models</Text>
            </Pressable>
          )}
        </Centered>
      )}

      <SafeAreaView style={styles.hud} pointerEvents="box-none" edges={['top', 'bottom']}>
        {/* Active-model chip (tap to manage) */}
        <Pressable style={styles.modelChip} onPress={() => setModelsOpen(true)}>
          <Text style={styles.modelChipText} numberOfLines={1}>
            {activeModel ? `▣ ${activeModel.name}` : '▣ Choose model'}
          </Text>
        </Pressable>

        {toast && (
          <View style={styles.toast}>
            <Text style={styles.toastText}>Saved “{toast.label}”</Text>
          </View>
        )}

        {/* Floating settings button (only useful with a model running) */}
        {activeModel && (
          <Pressable
            style={styles.fab}
            onPress={() => setSettingsOpen(true)}
            hitSlop={8}
            accessibilityLabel="Open detection filters"
          >
            <Text style={styles.fabIcon}>⚙</Text>
          </Pressable>
        )}
      </SafeAreaView>

      <SettingsScreen visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ModelsScreen visible={modelsOpen} onClose={() => setModelsOpen(false)} />
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={styles.centered}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  centered: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0b0f1a',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 14,
  },
  gateTitle: { color: '#f1f5f9', fontSize: 22, fontWeight: '700' },
  gateBody: { color: '#94a3b8', fontSize: 15, textAlign: 'center', lineHeight: 21 },
  gateBtn: { backgroundColor: '#22d3a7', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  gateBtnText: { color: '#0b0f1a', fontWeight: '700', fontSize: 16 },
  gateLink: { color: '#22d3a7', fontSize: 14, marginTop: 4 },

  hud: { flex: 1, justifyContent: 'space-between' },
  modelChip: {
    alignSelf: 'center',
    marginTop: 8,
    maxWidth: '70%',
    backgroundColor: 'rgba(11,15,26,0.78)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.25)',
  },
  modelChipText: { color: '#e2e8f0', fontSize: 13, fontWeight: '600' },
  toast: {
    position: 'absolute',
    top: 92,
    alignSelf: 'center',
    backgroundColor: 'rgba(34,211,167,0.92)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  toastText: { color: '#0b0f1a', fontWeight: '700', fontSize: 15 },
  fab: {
    alignSelf: 'flex-end',
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 20,
    marginBottom: 12,
    backgroundColor: 'rgba(11,15,26,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.3)',
  },
  fabIcon: { color: '#f1f5f9', fontSize: 26 },
});
