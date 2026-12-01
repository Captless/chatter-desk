import { AppError } from "./errors";

/**
 * Runs a storage action and converts unexpected Dexie/IndexedDB failures into
 * a message the UI can safely show. Domain errors pass through unchanged.
 */
export async function runStorage<T>(
  action: () => Promise<T>,
  fallback: string,
): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(fallback);
  }
}
