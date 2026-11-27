// src\lib\cloudinary\cloudinary-upload.service.ts
import type { ImagePickerAsset } from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { clientEnv } from "@/env/client";

type CloudinaryUploadResponse = {
  secure_url: string;
  public_id: string;
  original_filename?: string;
  error?: { message?: string };
};

export const cloudinaryUploadService = {
  async uploadImage(asset: ImagePickerAsset): Promise<CloudinaryUploadResponse> {
    return this.uploadImageFromUri(asset.uri, asset.fileName, asset.mimeType);
  },

  async uploadImageFromUri(
    uri: string,
    fileName?: string | null,
    mimeType?: string | null,
  ): Promise<CloudinaryUploadResponse> {
    const cloudName = clientEnv.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = clientEnv.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      throw new Error(
        "Cloudinary is not configured. Add the cloud name and unsigned upload preset to .env.",
      );
    }

    const resolvedFileName = fileName ?? `workout-cover-${Date.now()}.jpg`;
    const fileUri = uri.startsWith("file://") ? uri : `file://${uri}`;

    const result = await FileSystem.uploadAsync(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      fileUri,
      {
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: "file",
        mimeType: mimeType ?? "image/jpeg",
        headers: { Accept: "application/json" },
        parameters: {
          upload_preset: uploadPreset,
          folder: "repforge/workout-covers",
          filename_override: resolvedFileName,
        },
      },
    );

    let response: CloudinaryUploadResponse;
    try {
      response = JSON.parse(result.body) as CloudinaryUploadResponse;
    } catch {
      throw new Error(
        `Cloudinary returned an invalid response (${result.status}): ${result.body.slice(0, 200)}`,
      );
    }

    if (result.status < 200 || result.status >= 300 || !response.secure_url) {
      throw new Error(
        response.error?.message ?? `Cloudinary upload failed (${result.status})`,
      );
    }

    return response;
  },
};
