import * as Device from 'expo-device';
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';

import type { ModelEntry } from './catalog';

export interface DeviceProfile {
  modelName: string;
  osName: string;
  osVersion: string;
  totalRamMB: number | null;
  freeDiskMB: number | null;
  cpuArchs: string[];
  /** Human label for the acceleration path the app will try. */
  accelerator: string;
}

export async function getDeviceProfile(): Promise<DeviceProfile> {
  const totalRamMB = Device.totalMemory
    ? Math.round(Device.totalMemory / (1024 * 1024))
    : null;

  let freeDiskMB: number | null = null;
  try {
    const free = await FileSystem.getFreeDiskStorageAsync();
    freeDiskMB = Math.round(free / (1024 * 1024));
  } catch {
    freeDiskMB = null;
  }

  return {
    modelName: Device.modelName ?? 'Unknown device',
    osName: Device.osName ?? Platform.OS,
    osVersion: Device.osVersion ?? '',
    totalRamMB,
    freeDiskMB,
    cpuArchs: Device.supportedCpuArchitectures ?? [],
    accelerator:
      Platform.OS === 'ios'
        ? 'Apple Neural Engine / GPU (Core ML)'
        : 'GPU delegate (falls back to CPU)',
  };
}

export type FeasLevel = 'smooth' | 'usable' | 'heavy' | 'tight';

export interface Feasibility {
  level: FeasLevel;
  label: string;
  /** Rough, pre-benchmark FPS estimate, clearly an estimate. */
  estFps: string;
  note: string;
  fitsStorage: boolean | null;
}

// Pre-benchmark FPS guesses by compute tier. iOS Neural Engine tends to be
// faster than the Android GPU delegate for these models, hence the split.
const FPS_GUESS: Record<string, { ios: string; android: string }> = {
  light: { ios: '22–30', android: '15–25' },
  medium: { ios: '14–22', android: '9–16' },
  heavy: { ios: '6–12', android: '4–9' },
};

/**
 * Heuristic feasibility rating combining the model's compute tier with the
 * device's RAM and free storage. This is a *pre-run estimate* — the Models
 * screen can replace it with a real measured benchmark after download.
 */
export function assessFeasibility(entry: ModelEntry, profile: DeviceProfile): Feasibility {
  const ios = Platform.OS === 'ios';
  const guess = FPS_GUESS[entry.computeTier] ?? FPS_GUESS.medium;
  const estFps = ios ? guess.ios : guess.android;

  const fitsStorage =
    profile.freeDiskMB == null ? null : profile.freeDiskMB > entry.sizeMB + 50;

  // RAM-constrained? Drop a level and warn.
  const ramTight =
    profile.totalRamMB != null && profile.totalRamMB < entry.ramRecommendedMB;

  if (ramTight) {
    return {
      level: 'tight',
      label: 'Tight on RAM',
      estFps,
      note: `Model wants ~${entry.ramRecommendedMB} MB; device reports ${profile.totalRamMB} MB. May stutter or get killed in the background.`,
      fitsStorage,
    };
  }

  if (entry.computeTier === 'light') {
    return {
      level: 'smooth',
      label: 'Smooth',
      estFps,
      note: 'Comfortably real-time on this hardware.',
      fitsStorage,
    };
  }
  if (entry.computeTier === 'medium') {
    return {
      level: 'usable',
      label: 'Usable',
      estFps,
      note: 'Real-time on recent devices; expect some frame drops on older ones.',
      fitsStorage,
    };
  }
  return {
    level: 'heavy',
    label: 'Heavy',
    estFps,
    note: 'Best accuracy, but demanding. Smooth only on recent flagships.',
    fitsStorage,
  };
}
