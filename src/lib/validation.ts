import type { z } from "zod";
import { AppError } from "./errors";

/** Parses with a single user-facing error instead of a raw Zod issue dump. */
export function parseOrThrow<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AppError(result.error.issues[0]?.message ?? "Check the form and try again.");
  }
  return result.data;
}
