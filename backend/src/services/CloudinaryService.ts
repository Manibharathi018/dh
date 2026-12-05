import { configureCloudinary } from "../config/cloudinary";
import { config } from "../config/env";

export interface SignedUploadParams {
  signature: string;
  timestamp: number;
  cloudName: string;
  apiKey: string;
  folder: string;
}

export interface ICloudinaryService {
  isConfigured(): boolean;
  generateSignedUploadParams(folder?: string): SignedUploadParams;
  uploadBuffer(buffer: Buffer, folder?: string, resourceType?: "image" | "video" | "auto"): Promise<string>;
  deleteAssetByUrl(url: string): Promise<void>;
}

export class CloudinaryService implements ICloudinaryService {
  public isConfigured(): boolean {
    return Boolean(
      config.cloudinaryCloudName &&
        config.cloudinaryApiKey &&
        config.cloudinaryApiSecret
    );
  }

  public generateSignedUploadParams(folder = "dhanya"): SignedUploadParams {
    const cloudinary = configureCloudinary();
    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = { timestamp, folder };
    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      config.cloudinaryApiSecret
    );

    return {
      signature,
      timestamp,
      cloudName: config.cloudinaryCloudName,
      apiKey: config.cloudinaryApiKey,
      folder,
    };
  }

  public async uploadBuffer(
    buffer: Buffer,
    folder = "dhanya",
    resourceType: "image" | "video" | "auto" = "auto"
  ): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error("Cloudinary credentials are not configured on the server");
    }
    const cloudinary = configureCloudinary();
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: resourceType },
        (error, result) => {
          if (error || !result?.secure_url) {
            reject(error || new Error("Cloudinary upload failed"));
            return;
          }
          resolve(result.secure_url);
        }
      );
      stream.end(buffer);
    });
  }

  public async deleteAssetByUrl(url: string): Promise<void> {
    if (!this.isConfigured() || !url || !url.includes("res.cloudinary.com")) {
      return;
    }
    const publicId = this.extractPublicId(url);
    if (!publicId) return;

    const cloudinary = configureCloudinary();
    const resourceType = url.includes("/video/upload/") ? "video" : "image";
    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    } catch (err) {
      console.warn("[CLOUDINARY] Non-fatal asset deletion failure:", (err as Error).message);
    }
  }

  private extractPublicId(url: string): string | null {
    const marker = "/upload/";
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    let suffix = url.slice(idx + marker.length);
    // Strip optional transformation segments and version prefix (e.g. f_auto,q_auto/v12345/)
    const parts = suffix.split("/").filter((p) => {
      if (/^v\d+$/.test(p)) return false;
      const isTransform = p.includes(",") || /^(f|q|w|h|c|so|ar|dpr|b|e|g|l|u|pg|fl|ac|br|vc|vs)_/.test(p);
      return !isTransform;
    });
    suffix = parts.join("/");
    // Remove file extension
    return suffix.replace(/\.[^/.]+$/, "") || null;
  }
}
