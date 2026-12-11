import { Platform } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { PickedMediaFile } from "../api/services";

export interface PickMediaOptions {
  kind: "image" | "video";
  multiple?: boolean;
}

function mapPickerAssets(
  assets: ImagePicker.ImagePickerAsset[] | null | undefined
): PickedMediaFile[] {
  if (!assets || assets.length === 0) return [];
  return assets
    .filter((a) => Boolean(a?.uri))
    .map((a) => ({
      uri: a.uri,
      fileName: a.fileName,
      mimeType: a.mimeType,
    }));
}

function mapDocumentAssets(
  assets: DocumentPicker.DocumentPickerAsset[] | null | undefined
): PickedMediaFile[] {
  if (!assets || assets.length === 0) return [];
  return assets
    .filter((a) => Boolean(a?.uri))
    .map((a) => ({
      uri: a.uri,
      fileName: a.name,
      mimeType: a.mimeType,
    }));
}

/**
 * Picks images or videos reliably across Android, iOS, and Web.
 * 1. Tries Expo ImagePicker (system Photo Picker, then single-select fallback).
 * 2. If ImagePicker fails on a device/OEM, automatically falls back to
 *    DocumentPicker (Android ACTION_OPEN_DOCUMENT), copying to cache as file://.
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
      const mapped = mapPickerAssets(result.assets);
      if (mapped.length > 0) return mapped;
    } catch (err) {
      lastError = err;
    }
  }

  // Fallback to ACTION_OPEN_DOCUMENT via expo-document-picker
  try {
    const docRes = await DocumentPicker.getDocumentAsync({
      type: options.kind === "video" ? "video/*" : "image/*",
      multiple: Boolean(options.multiple),
      copyToCacheDirectory: true,
    });
    if (docRes.canceled) return [];
    const mapped = mapDocumentAssets(docRes.assets);
    if (mapped.length > 0) return mapped;
  } catch (docErr) {
    lastError = docErr;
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
      return mapPickerAssets(pending.assets);
    }
    return [];
  } catch {
    return [];
  }
}
