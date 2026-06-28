import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';

/** Root folder for organized snaps inside the app's sandbox. */
export const SNAPS_ROOT = `${FileSystem.documentDirectory}snaps/`;

function sanitize(label: string): string {
  return label.replace(/[^a-z0-9-_]/gi, '_').toLowerCase();
}

async function ensureDir(dir: string): Promise<void> {
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
}

export interface SaveResult {
  uri: string;
  label: string;
}

/**
 * Copy a captured photo into /snaps/<label>/<timestamp>.jpg and, when permitted,
 * mirror it into a "LabelMaker/<label>" album in the device photo library.
 *
 * @param sourceUri  file:// path returned by Camera.takePhoto()
 * @param label      detected COCO class, used as the folder name
 * @param saveToLibrary  also copy into the OS photo library (best effort)
 */
export async function saveSnap(
  sourceUri: string,
  label: string,
  saveToLibrary = true,
): Promise<SaveResult> {
  const folder = sanitize(label);
  const dir = `${SNAPS_ROOT}${folder}/`;
  await ensureDir(dir);

  const filename = `${folder}_${Date.now()}.jpg`;
  const destUri = `${dir}${filename}`;

  const normalizedSource = sourceUri.startsWith('file://')
    ? sourceUri
    : `file://${sourceUri}`;

  await FileSystem.copyAsync({ from: normalizedSource, to: destUri });

  if (saveToLibrary) {
    try {
      const perm = await MediaLibrary.getPermissionsAsync();
      if (perm.granted || perm.status === 'granted') {
        const asset = await MediaLibrary.createAssetAsync(destUri);
        const albumName = `LabelMaker/${folder}`;
        const album = await MediaLibrary.getAlbumAsync(albumName);
        if (album) {
          await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
        } else {
          await MediaLibrary.createAlbumAsync(albumName, asset, false);
        }
      }
    } catch (e) {
      // Library save is best-effort; the on-disk copy is the source of truth.
      console.warn('Media library save failed', e);
    }
  }

  return { uri: destUri, label };
}
