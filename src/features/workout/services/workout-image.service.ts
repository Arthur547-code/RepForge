// src\features\workout\services\workout-image.service.ts
import * as FileSystem from "expo-file-system/legacy";

const WORKOUT_IMAGE_DIRECTORY = "workout-covers";

function getFileExtension(uri: string) {
  const extension = uri.split("?")[0].split(".").pop();
  return extension && extension.length <= 5 ? extension : "jpg";
}

export const workoutImageService = {
  async getAvailableLocalUri(uri: string | null | undefined): Promise<string | null> {
    if (!uri) return null;

    try {
      const info = await FileSystem.getInfoAsync(uri);
      return info.exists ? uri : null;
    } catch {
      return null;
    }
  },

  async persist(uri: string, workoutId: string): Promise<string> {
    const documentDirectory = FileSystem.documentDirectory;
    if (!documentDirectory) {
      throw new Error("Local document storage is unavailable");
    }

    const directory = `${documentDirectory}${WORKOUT_IMAGE_DIRECTORY}/`;
    const directoryInfo = await FileSystem.getInfoAsync(directory);
    if (!directoryInfo.exists) {
      await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    }

    const destination =
      `${directory}${workoutId}-${Date.now()}.${getFileExtension(uri)}`;

    await FileSystem.copyAsync({ from: uri, to: destination });
    return destination;
  },

  async delete(uri: string | null | undefined) {
    if (!uri) return;
    try {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    } catch (error) {
      console.warn("[WORKOUT_IMAGE_DELETE_ERROR]", error);
    }
  },
};
