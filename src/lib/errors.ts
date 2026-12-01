/**
 * Error with copy that is safe to show to the user.
 * Anything else that escapes a service is treated as a storage failure.
 */
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export function userMessage(error: unknown, fallback: string): string {
  return error instanceof AppError && error.message ? error.message : fallback;
}
