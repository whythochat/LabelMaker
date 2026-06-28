import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import { loadTensorflowModel } from 'react-native-fast-tflite';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { labelsFor } from '../constants/cocoLabels';
import { DELEGATE } from '../detection/delegate';
import { MODEL_CATALOG, type ModelEntry } from './catalog';
import {
  assessFeasibility,
  getDeviceProfile,
  type DeviceProfile,
  type Feasibility,
} from './deviceCapability';

const STORAGE_KEY = '@labelmaker/models/v1';
const MODELS_DIR = `${FileSystem.documentDirectory}models/`;

interface DownloadRecord {
  fileUri: string;
  sizeBytes: number;
  downloadedAt: number;
}

interface BenchmarkRecord {
  msPerFrame: number;
  fps: number;
  at: number;
}

interface PersistedState {
  downloads: Record<string, DownloadRecord>;
  benchmarks: Record<string, BenchmarkRecord>;
  customEntries: ModelEntry[];
  activeId: string | null;
}

/** The model the camera should run, resolved to a usable local file. */
export interface ActiveModel {
  id: string;
  name: string;
  fileUri: string;
  inputSize: number;
  quantization: ModelEntry['quantization'];
  labels: string[];
}

interface ModelState {
  ready: boolean;
  device: DeviceProfile | null;
  entries: ModelEntry[];
  downloads: Record<string, DownloadRecord>;
  benchmarks: Record<string, BenchmarkRecord>;
  /** id -> 0..1 while downloading; absent when idle. */
  progress: Record<string, number>;
  benchmarking: string | null;
  activeId: string | null;
  activeModel: ActiveModel | null;

  feasibility: (entry: ModelEntry) => Feasibility | null;
  download: (entry: ModelEntry) => Promise<void>;
  remove: (entry: ModelEntry) => Promise<void>;
  setActive: (id: string) => void;
  benchmark: (entry: ModelEntry) => Promise<void>;
  addCustom: (entry: ModelEntry) => void;
}

const ModelContext = createContext<ModelState | undefined>(undefined);

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(MODELS_DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(MODELS_DIR, { intermediates: true });
}

export function ModelProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [device, setDevice] = useState<DeviceProfile | null>(null);
  const [downloads, setDownloads] = useState<Record<string, DownloadRecord>>({});
  const [benchmarks, setBenchmarks] = useState<Record<string, BenchmarkRecord>>({});
  const [customEntries, setCustomEntries] = useState<ModelEntry[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [benchmarking, setBenchmarking] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const entries = useMemo(() => [...MODEL_CATALOG, ...customEntries], [customEntries]);

  // Load device profile + persisted state on mount.
  useEffect(() => {
    (async () => {
      try {
        await ensureDir();
        const [profile, raw] = await Promise.all([
          getDeviceProfile(),
          AsyncStorage.getItem(STORAGE_KEY),
        ]);
        setDevice(profile);
        if (raw) {
          const p: PersistedState = JSON.parse(raw);
          // Drop download records whose files no longer exist on disk.
          const valid: Record<string, DownloadRecord> = {};
          await Promise.all(
            Object.entries(p.downloads ?? {}).map(async ([id, rec]) => {
              const info = await FileSystem.getInfoAsync(rec.fileUri);
              if (info.exists) valid[id] = rec;
            }),
          );
          setDownloads(valid);
          setBenchmarks(p.benchmarks ?? {});
          setCustomEntries(p.customEntries ?? []);
          setActiveId(p.activeId && valid[p.activeId] ? p.activeId : null);
        }
      } catch (e) {
        console.warn('Model state load failed', e);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persist = useCallback(
    (next: Partial<PersistedState>) => {
      const payload: PersistedState = {
        downloads,
        benchmarks,
        customEntries,
        activeId,
        ...next,
      };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch((e) =>
        console.warn('Model state persist failed', e),
      );
    },
    [downloads, benchmarks, customEntries, activeId],
  );

  const download = useCallback(
    async (entry: ModelEntry) => {
      await ensureDir();
      const dest = `${MODELS_DIR}${entry.id}.tflite`;
      setProgress((p) => ({ ...p, [entry.id]: 0 }));
      try {
        const resumable = FileSystem.createDownloadResumable(
          entry.url,
          dest,
          {},
          (p) => {
            const ratio =
              p.totalBytesExpectedToWrite > 0
                ? p.totalBytesWritten / p.totalBytesExpectedToWrite
                : 0;
            setProgress((prev) => ({ ...prev, [entry.id]: ratio }));
          },
        );
        const result = await resumable.downloadAsync();
        if (!result) throw new Error('Download returned no result');

        const info = await FileSystem.getInfoAsync(result.uri, { size: true });
        const sizeBytes = info.exists && 'size' in info ? (info.size ?? 0) : 0;

        // Guard against an HTML error page saved as .tflite (link rot).
        if (sizeBytes < 4096) {
          await FileSystem.deleteAsync(result.uri, { idempotent: true });
          throw new Error(
            'Downloaded file is too small to be a model — the URL may be dead. Try the source page or paste a direct .tflite URL.',
          );
        }

        const rec: DownloadRecord = { fileUri: result.uri, sizeBytes, downloadedAt: Date.now() };
        setDownloads((prev) => {
          const next = { ...prev, [entry.id]: rec };
          persist({ downloads: next });
          return next;
        });
      } finally {
        setProgress((prev) => {
          const next = { ...prev };
          delete next[entry.id];
          return next;
        });
      }
    },
    [persist],
  );

  const remove = useCallback(
    async (entry: ModelEntry) => {
      const rec = downloads[entry.id];
      if (rec) await FileSystem.deleteAsync(rec.fileUri, { idempotent: true });
      setDownloads((prev) => {
        const next = { ...prev };
        delete next[entry.id];
        persist({ downloads: next });
        return next;
      });
      setBenchmarks((prev) => {
        const next = { ...prev };
        delete next[entry.id];
        return next;
      });
      if (activeId === entry.id) {
        setActiveId(null);
        persist({ activeId: null });
      }
    },
    [downloads, activeId, persist],
  );

  const setActive = useCallback(
    (id: string) => {
      setActiveId(id);
      persist({ activeId: id });
    },
    [persist],
  );

  const addCustom = useCallback(
    (entry: ModelEntry) => {
      setCustomEntries((prev) => {
        const next = [...prev, entry];
        persist({ customEntries: next });
        return next;
      });
    },
    [persist],
  );

  /**
   * Real on-device benchmark: load the model with the hardware delegate and time
   * repeated inferences on a zeroed input. Replaces the heuristic estimate with
   * a measured ms/frame for THIS device.
   */
  const benchmark = useCallback(
    async (entry: ModelEntry) => {
      const rec = downloads[entry.id];
      if (!rec) return;
      setBenchmarking(entry.id);
      try {
        const model = await loadTensorflowModel({ url: rec.fileUri }, DELEGATE);
        const n = entry.inputSize * entry.inputSize * 3;
        const input =
          entry.quantization === 'int8' ? new Uint8Array(n) : new Float32Array(n);

        // Warm up (first runs allocate buffers / compile the delegate).
        for (let i = 0; i < 3; i++) model.runSync([input]);

        const iterations = 20;
        const start = Date.now();
        for (let i = 0; i < iterations; i++) model.runSync([input]);
        const msPerFrame = (Date.now() - start) / iterations;
        const fps = msPerFrame > 0 ? 1000 / msPerFrame : 0;

        const result: BenchmarkRecord = { msPerFrame, fps, at: Date.now() };
        setBenchmarks((prev) => {
          const next = { ...prev, [entry.id]: result };
          persist({ benchmarks: next });
          return next;
        });
      } catch (e) {
        console.warn('Benchmark failed', e);
        throw e;
      } finally {
        setBenchmarking(null);
      }
    },
    [downloads, persist],
  );

  const feasibility = useCallback(
    (entry: ModelEntry) => (device ? assessFeasibility(entry, device) : null),
    [device],
  );

  const activeModel = useMemo<ActiveModel | null>(() => {
    if (!activeId) return null;
    const entry = entries.find((e) => e.id === activeId);
    const rec = downloads[activeId];
    if (!entry || !rec) return null;
    return {
      id: entry.id,
      name: entry.name,
      fileUri: rec.fileUri,
      inputSize: entry.inputSize,
      quantization: entry.quantization,
      labels: labelsFor(entry.labelMap),
    };
  }, [activeId, entries, downloads]);

  const value = useMemo<ModelState>(
    () => ({
      ready,
      device,
      entries,
      downloads,
      benchmarks,
      progress,
      benchmarking,
      activeId,
      activeModel,
      feasibility,
      download,
      remove,
      setActive,
      benchmark,
      addCustom,
    }),
    [
      ready, device, entries, downloads, benchmarks, progress, benchmarking,
      activeId, activeModel, feasibility, download, remove, setActive, benchmark, addCustom,
    ],
  );

  return <ModelContext.Provider value={value}>{children}</ModelContext.Provider>;
}

export function useModels(): ModelState {
  const ctx = useContext(ModelContext);
  if (!ctx) throw new Error('useModels must be used within a ModelProvider');
  return ctx;
}
