import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { PickedMediaFile } from "../api/services";

export interface PickMediaOptions {
  kind: "image" | "video";
  multiple?: boolean;
}

function mapAssets(assets: ImagePicker.ImagePickerAsset[] | null | undefined): PickedMediaFile[] {
  if (!assets || assets.length === 0) return [];
  return assets
    .filter((a) => Boolean(a?.uri))
    .map((a) => ({
      uri: a.uri,
      fileName: a.fileName,
      mimeType: a.mimeType,
    }));
}

/**
 * Picks images or videos reliably across Android, iOS, and Web.
 * Tries the system Photo Picker first, then falls back to single-select
 * and Android legacy ACTION_GET_CONTENT if the device's Photo Picker fails.
 */
export async function pickMediaFromLibrary(
  options: PickMediaOptions
): Promise<PickedMediaFile[]> {
  if (Platform.OS === "ios") {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      throw new Error("Allow photo library access in Settings to pick media.");
    }
  }

  const mediaTypes: ImagePicker.MediaType[] =
    options.kind === "video" ? ["videos"] : ["images"];

  const attempts: ImagePicker.ImagePickerOptions[] =
    Platform.OS === "android"
      ? [
          {
            mediaTypes,
            allowsMultipleSelection: Boolean(options.multiple),
            quality: 1,
            exif: false,
          },
          ...(options.multiple
            ? [
                {
                  mediaTypes,
                  allowsMultipleSelection: false,
                  quality: 1,
                  exif: false,
                },
              ]
            : []),
          {
            mediaTypes,
            allowsMultipleSelection: false,
            quality: 1,
            exif: false,
            legacy: true,
          },
        ]
      : [
          {
            mediaTypes,
            allowsMultipleSelection: Boolean(options.multiple),
            quality: 1,
            exif: false,
          },
        ];

  let lastError: unknown = null;
  for (const opts of attempts) {
    try {
      const result = await ImagePicker.launchImageLibraryAsync(opts);
      if (result.canceled) return [];
      const mapped = mapAssets(result.assets);
      if (mapped.length > 0) return mapped;
    } catch (err) {
      lastError = err;
    }
  }

  if (lastError) {
    throw lastError;
  }
  return [];
}

export async function recoverPendingPickedMedia(): Promise<PickedMediaFile[]> {
  if (Platform.OS !== "android") return [];
  try {
    const pending = await ImagePicker.getPendingResultAsync();
    if (!pending) return [];
    if ("canceled" in pending && !pending.canceled) {
      return mapAssets(pending.assets);
    }
    return [];
  } catch {
    return [];
  }
}
