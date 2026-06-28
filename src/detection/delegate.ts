import { Platform } from 'react-native';

/**
 * Hardware acceleration delegate per platform.
 *   iOS     → Core ML (runs on the Apple Neural Engine / GPU)
 *   Android → GPU delegate
 * fast-tflite silently falls back to CPU if the delegate can't initialize.
 */
export const DELEGATE: 'core-ml' | 'android-gpu' =
  Platform.OS === 'ios' ? 'core-ml' : 'android-gpu';
