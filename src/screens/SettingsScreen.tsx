import Slider from '@react-native-community/slider';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COCO_LABELS } from '../constants/cocoLabels';
import { useSettings } from '../settings/SettingsContext';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function SettingsScreen({ visible, onClose }: Props) {
  const { enabledLabels, threshold, toggleLabel, setThreshold, isEnabled } = useSettings();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COCO_LABELS;
    return COCO_LABELS.filter((l) => l.includes(q));
  }, [query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.title}>Detection filters</Text>
          <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
            <Text style={styles.closeText}>Done</Text>
          </Pressable>
        </View>

        <View style={styles.thresholdBlock}>
          <View style={styles.thresholdRow}>
            <Text style={styles.thresholdLabel}>Auto-snap confidence</Text>
            <Text style={styles.thresholdValue}>{Math.round(threshold * 100)}%</Text>
          </View>
          <Slider
            minimumValue={0.3}
            maximumValue={0.99}
            step={0.01}
            value={threshold}
            onValueChange={setThreshold}
            minimumTrackTintColor="#22d3a7"
            maximumTrackTintColor="#334155"
            thumbTintColor="#22d3a7"
          />
          <Text style={styles.hint}>
            {enabledLabels.size === 0
              ? 'No labels armed — detecting everything, saving nothing.'
              : `${enabledLabels.size} label${enabledLabels.size === 1 ? '' : 's'} armed for auto-snap.`}
          </Text>
        </View>

        <TextInput
          style={styles.search}
          placeholder="Search classes…"
          placeholderTextColor="#64748b"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <FlatList
          data={filtered}
          keyExtractor={(item) => item}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>{item}</Text>
              <Switch
                value={isEnabled(item)}
                onValueChange={() => toggleLabel(item)}
                trackColor={{ true: '#22d3a7', false: '#334155' }}
                thumbColor="#e2e8f0"
              />
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No classes match “{query}”.</Text>}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b0f1a' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  title: { color: '#f1f5f9', fontSize: 22, fontWeight: '700' },
  closeBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  closeText: { color: '#22d3a7', fontSize: 16, fontWeight: '600' },
  thresholdBlock: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1e293b',
  },
  thresholdRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  thresholdLabel: { color: '#cbd5e1', fontSize: 15 },
  thresholdValue: { color: '#22d3a7', fontSize: 15, fontWeight: '700' },
  hint: { color: '#64748b', fontSize: 12, marginTop: 6 },
  search: {
    margin: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#1e293b',
    borderRadius: 10,
    color: '#f1f5f9',
    fontSize: 15,
  },
  listContent: { paddingHorizontal: 20, paddingBottom: 32 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1e293b',
  },
  rowLabel: { color: '#e2e8f0', fontSize: 16, textTransform: 'capitalize' },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 24 },
});
