import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeCustomEntry, type ModelEntry } from '../models/catalog';
import type { FeasLevel } from '../models/deviceCapability';
import { useModels } from '../models/ModelContext';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const LEVEL_COLORS: Record<FeasLevel, string> = {
  smooth: '#22d3a7',
  usable: '#60a5fa',
  heavy: '#f59e0b',
  tight: '#f87171',
};

export default function ModelsScreen({ visible, onClose }: Props) {
  const {
    device, entries, downloads, benchmarks, progress, benchmarking, activeId,
    feasibility, download, remove, setActive, benchmark, addCustom,
  } = useModels();

  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customSize, setCustomSize] = useState('300');

  const handleDownload = async (entry: ModelEntry) => {
    try {
      await download(entry);
    } catch (e: any) {
      Alert.alert('Download failed', e?.message ?? 'Could not download the model.');
    }
  };

  const handleBenchmark = async (entry: ModelEntry) => {
    try {
      await benchmark(entry);
    } catch {
      Alert.alert('Benchmark failed', 'Could not run the model. Check the output format / input size.');
    }
  };

  const addCustomModel = () => {
    const url = customUrl.trim();
    if (!url.startsWith('http')) {
      Alert.alert('Invalid URL', 'Paste a direct https:// link to a .tflite file.');
      return;
    }
    const size = parseInt(customSize, 10) || 300;
    addCustom(makeCustomEntry({ name: customName, url, inputSize: size }));
    setCustomName('');
    setCustomUrl('');
    setShowCustom(false);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.title}>Models</Text>
          <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
            <Text style={styles.closeText}>Done</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Device profile */}
          {device && (
            <View style={styles.deviceCard}>
              <Text style={styles.deviceTitle}>{device.modelName}</Text>
              <Text style={styles.deviceLine}>
                {device.osName} {device.osVersion} · {device.cpuArchs[0] ?? 'arm'}
              </Text>
              <View style={styles.deviceStats}>
                <Stat label="RAM" value={device.totalRamMB ? `${(device.totalRamMB / 1024).toFixed(1)} GB` : '—'} />
                <Stat label="Free storage" value={device.freeDiskMB ? `${(device.freeDiskMB / 1024).toFixed(1)} GB` : '—'} />
              </View>
              <Text style={styles.accel}>⚡ {device.accelerator}</Text>
            </View>
          )}

          <Text style={styles.note}>
            FPS figures are estimates until you run a real benchmark. Catalog URLs are
            best-effort and may need refreshing — paste a direct .tflite URL if one fails.
          </Text>

          {/* Custom URL */}
          <Pressable style={styles.customToggle} onPress={() => setShowCustom((s) => !s)}>
            <Text style={styles.customToggleText}>
              {showCustom ? '− Hide custom URL' : '+ Add a model from a URL'}
            </Text>
          </Pressable>
          {showCustom && (
            <View style={styles.customForm}>
              <TextInput
                style={styles.input}
                placeholder="Name (e.g. My SSD model)"
                placeholderTextColor="#64748b"
                value={customName}
                onChangeText={setCustomName}
              />
              <TextInput
                style={styles.input}
                placeholder="https://…/model.tflite"
                placeholderTextColor="#64748b"
                value={customUrl}
                onChangeText={setCustomUrl}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TextInput
                style={styles.input}
                placeholder="Input size (e.g. 300)"
                placeholderTextColor="#64748b"
                value={customSize}
                onChangeText={setCustomSize}
                keyboardType="number-pad"
              />
              <Pressable style={styles.addBtn} onPress={addCustomModel}>
                <Text style={styles.addBtnText}>Add to list</Text>
              </Pressable>
            </View>
          )}

          {/* Model cards */}
          {entries.map((entry) => {
            const feas = feasibility(entry);
            const dl = downloads[entry.id];
            const bench = benchmarks[entry.id];
            const prog = progress[entry.id];
            const isDownloading = prog !== undefined;
            const isActive = activeId === entry.id;
            const isBenchmarking = benchmarking === entry.id;
            const realSizeMB = dl ? (dl.sizeBytes / (1024 * 1024)).toFixed(1) : null;

            return (
              <View key={entry.id} style={[styles.card, isActive && styles.cardActive]}>
                <View style={styles.cardHead}>
                  <Text style={styles.cardName}>{entry.name}</Text>
                  {feas && (
                    <View style={[styles.badge, { backgroundColor: LEVEL_COLORS[feas.level] }]}>
                      <Text style={styles.badgeText}>{feas.label}</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.cardDesc}>{entry.description}</Text>

                <View style={styles.metaRow}>
                  <Meta label="Size" value={realSizeMB ? `${realSizeMB} MB` : `~${entry.sizeMB} MB`} />
                  <Meta label="Input" value={`${entry.inputSize}²`} />
                  <Meta label="Quant" value={entry.quantization} />
                  <Meta label="Labels" value={entry.labelMap} />
                </View>

                {feas && (
                  <Text style={styles.feasNote}>
                    {bench
                      ? `Measured: ${bench.fps.toFixed(1)} FPS (${bench.msPerFrame.toFixed(1)} ms/frame) on this device`
                      : `Est. ${feas.estFps} FPS · ${feas.note}`}
                  </Text>
                )}
                {feas?.fitsStorage === false && (
                  <Text style={styles.warn}>⚠ Not enough free storage for this download.</Text>
                )}

                <Text style={styles.source}>
                  {entry.source} ·{' '}
                  <Text style={styles.link} onPress={() => Linking.openURL(entry.pageUrl)}>
                    source page ↗
                  </Text>
                </Text>

                {/* Actions */}
                {isDownloading ? (
                  <View style={styles.progressWrap}>
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${Math.round((prog ?? 0) * 100)}%` }]} />
                    </View>
                    <Text style={styles.progressText}>{Math.round((prog ?? 0) * 100)}%</Text>
                  </View>
                ) : dl ? (
                  <View style={styles.actionRow}>
                    <Pressable
                      style={[styles.actionBtn, isActive ? styles.activeBtn : styles.useBtn]}
                      onPress={() => setActive(entry.id)}
                      disabled={isActive}
                    >
                      <Text style={[styles.actionText, isActive && { color: '#0b0f1a' }]}>
                        {isActive ? '✓ In use' : 'Use'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[styles.actionBtn, styles.secondaryBtn]}
                      onPress={() => handleBenchmark(entry)}
                      disabled={isBenchmarking}
                    >
                      {isBenchmarking ? (
                        <ActivityIndicator size="small" color="#e2e8f0" />
                      ) : (
                        <Text style={styles.secondaryText}>Benchmark</Text>
                      )}
                    </Pressable>
                    <Pressable
                      style={[styles.actionBtn, styles.deleteBtn]}
                      onPress={() => remove(entry)}
                    >
                      <Text style={styles.deleteText}>Delete</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable style={styles.downloadBtn} onPress={() => handleDownload(entry)}>
                    <Text style={styles.downloadText}>Download · ~{entry.sizeMB} MB</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.meta}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b0f1a' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
  },
  title: { color: '#f1f5f9', fontSize: 22, fontWeight: '700' },
  closeBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  closeText: { color: '#22d3a7', fontSize: 16, fontWeight: '600' },
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },

  deviceCard: { backgroundColor: '#111827', borderRadius: 14, padding: 16, marginBottom: 12 },
  deviceTitle: { color: '#f1f5f9', fontSize: 18, fontWeight: '700' },
  deviceLine: { color: '#94a3b8', fontSize: 13, marginTop: 2 },
  deviceStats: { flexDirection: 'row', gap: 24, marginTop: 12 },
  stat: {},
  statValue: { color: '#e2e8f0', fontSize: 18, fontWeight: '700' },
  statLabel: { color: '#64748b', fontSize: 12 },
  accel: { color: '#22d3a7', fontSize: 13, marginTop: 12 },

  note: { color: '#64748b', fontSize: 12, lineHeight: 17, marginBottom: 12 },

  customToggle: { paddingVertical: 8 },
  customToggleText: { color: '#60a5fa', fontSize: 14, fontWeight: '600' },
  customForm: { gap: 8, marginBottom: 12 },
  input: {
    backgroundColor: '#1e293b', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
    color: '#f1f5f9', fontSize: 14,
  },
  addBtn: { backgroundColor: '#60a5fa', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  addBtnText: { color: '#0b0f1a', fontWeight: '700' },

  card: { backgroundColor: '#111827', borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: 'transparent' },
  cardActive: { borderColor: '#22d3a7' },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardName: { color: '#f1f5f9', fontSize: 16, fontWeight: '700', flex: 1, marginRight: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  badgeText: { color: '#0b0f1a', fontSize: 12, fontWeight: '700' },
  cardDesc: { color: '#94a3b8', fontSize: 13, marginTop: 6, lineHeight: 18 },

  metaRow: { flexDirection: 'row', gap: 18, marginTop: 12, flexWrap: 'wrap' },
  meta: {},
  metaLabel: { color: '#64748b', fontSize: 11 },
  metaValue: { color: '#cbd5e1', fontSize: 14, fontWeight: '600' },

  feasNote: { color: '#94a3b8', fontSize: 12, marginTop: 10, fontStyle: 'italic' },
  warn: { color: '#f87171', fontSize: 12, marginTop: 6 },
  source: { color: '#64748b', fontSize: 12, marginTop: 10 },
  link: { color: '#60a5fa' },

  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  progressTrack: { flex: 1, height: 8, backgroundColor: '#1e293b', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, backgroundColor: '#22d3a7' },
  progressText: { color: '#cbd5e1', fontSize: 13, width: 40, textAlign: 'right' },

  downloadBtn: { backgroundColor: '#22d3a7', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 14 },
  downloadText: { color: '#0b0f1a', fontWeight: '700', fontSize: 15 },

  actionRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  actionBtn: { flex: 1, borderRadius: 10, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' },
  useBtn: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#22d3a7' },
  activeBtn: { backgroundColor: '#22d3a7' },
  secondaryBtn: { backgroundColor: '#1e293b' },
  deleteBtn: { backgroundColor: '#1e293b' },
  actionText: { color: '#22d3a7', fontWeight: '700', fontSize: 14 },
  secondaryText: { color: '#e2e8f0', fontWeight: '600', fontSize: 14 },
  deleteText: { color: '#f87171', fontWeight: '600', fontSize: 14 },
});
