import { api } from "@/lib/axios";

export interface SignedUploadParams {
  signature: string;
  timestamp: number;
  cloudName: string;
  apiKey: string;
  folder: string;
}

export interface UploadToCloudinaryOptions {
  folder?: string;
  resourceType?: "image" | "video" | "auto";
}

/**
 * Uploads a File directly to Cloudinary using server-generated signed parameters
 * from `/api/admin/media/sign`. Falls back to unsigned upload only when the
 * backend reports Cloudinary is unconfigured (503) and public preset env vars
 * are explicitly provided.
 */
export async function uploadToCloudinary(
  file: File,
  options: UploadToCloudinaryOptions = {}
): Promise<string> {
  const folder = options.folder ?? "dhanya";
  const resourceType =
    options.resourceType ??
    (file.type.startsWith("video/") ? "video" : "image");

  let signedParams: SignedUploadParams | null = null;
  try {
    const signRes = await api.post<SignedUploadParams>("/admin/media/sign", { folder });
    signedParams = signRes.data;
  } catch (err: any) {
    const status = err?.response?.status;
    const publicCloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
    const publicPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim();

    if (status === 503 && publicCloud && publicPreset) {
      return uploadUnsigned(file, publicCloud, publicPreset, resourceType);
    }

    const msg =
      err?.response?.data?.message ||
      err?.message ||
      "Failed to authorize Cloudinary upload.";
    throw new Error(msg);
  }

  if (!signedParams?.cloudName || !signedParams?.apiKey || !signedParams?.signature) {
    throw new Error("Invalid Cloudinary signature response from server.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signedParams.apiKey);
  formData.append("timestamp", String(signedParams.timestamp));
  formData.append("signature", signedParams.signature);
  if (signedParams.folder) {
    formData.append("folder", signedParams.folder);
  }

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${signedParams.cloudName}/${resourceType}/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await res.json();
  if (!res.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || "Failed to upload media to Cloudinary.");
  }

  return data.secure_url as string;
}

async function uploadUnsigned(
  file: File,
  cloudName: string,
  uploadPreset: string,
  resourceType: "image" | "video" | "auto"
): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await res.json();
  if (!res.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || "Failed to upload media to Cloudinary.");
  }

  return data.secure_url as string;
}
