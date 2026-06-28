import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const STORAGE_KEY = '@labelmaker/settings/v1';

/** Detection confidence shown on screen; boxes below this are never drawn. */
export const DISPLAY_THRESHOLD = 0.4;

/** Default auto-snap confidence threshold (0..1). */
const DEFAULT_THRESHOLD = 0.8;

/** Minimum seconds between snaps of the same label. */
export const COOLDOWN_SECONDS = 3;

interface PersistedSettings {
  enabledLabels: string[];
  threshold: number;
}

interface SettingsState {
  /** Labels the user has opted in to auto-snapping. Default: empty (save nothing). */
  enabledLabels: Set<string>;
  /** Auto-snap confidence threshold, 0..1. */
  threshold: number;
  ready: boolean;
  toggleLabel: (label: string) => void;
  setThreshold: (value: number) => void;
  isEnabled: (label: string) => boolean;
}

const SettingsContext = createContext<SettingsState | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [enabledLabels, setEnabledLabels] = useState<Set<string>>(new Set());
  const [threshold, setThresholdState] = useState<number>(DEFAULT_THRESHOLD);
  const [ready, setReady] = useState(false);

  // Load persisted settings once on mount (fully offline — AsyncStorage is local).
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: PersistedSettings = JSON.parse(raw);
          setEnabledLabels(new Set(parsed.enabledLabels ?? []));
          if (typeof parsed.threshold === 'number') {
            setThresholdState(parsed.threshold);
          }
        }
      } catch (e) {
        console.warn('Failed to load settings', e);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persist = useCallback((labels: Set<string>, thr: number) => {
    const payload: PersistedSettings = {
      enabledLabels: Array.from(labels),
      threshold: thr,
    };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch((e) =>
      console.warn('Failed to persist settings', e),
    );
  }, []);

  const toggleLabel = useCallback(
    (label: string) => {
      setEnabledLabels((prev) => {
        const next = new Set(prev);
        if (next.has(label)) next.delete(label);
        else next.add(label);
        persist(next, threshold);
        return next;
      });
    },
    [persist, threshold],
  );

  const setThreshold = useCallback(
    (value: number) => {
      setThresholdState(value);
      persist(enabledLabels, value);
    },
    [persist, enabledLabels],
  );

  const isEnabled = useCallback(
    (label: string) => enabledLabels.has(label),
    [enabledLabels],
  );

  const value = useMemo<SettingsState>(
    () => ({ enabledLabels, threshold, ready, toggleLabel, setThreshold, isEnabled }),
    [enabledLabels, threshold, ready, toggleLabel, setThreshold, isEnabled],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsState {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within a SettingsProvider');
  return ctx;
}
