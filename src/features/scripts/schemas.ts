import { z } from "zod";

const scriptText = z
  .string()
  .trim()
  .min(1, "Add the script text before saving.")
  .max(20_000, "Keep a script under 20,000 characters.");

const categoryId = z.string().min(1).nullable();

const subcategory = z.string().trim().max(80, "Keep the subcategory short.").nullable();

const tags = z
  .array(z.string().trim().min(1).max(40, "Tags can be at most 40 characters."))
  .max(20, "Use at most 20 tags.");

export const scriptInputSchema = z.object({
  text: scriptText,
  categoryId,
  subcategory,
  tags,
});

export type ScriptInput = z.infer<typeof scriptInputSchema>;

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a category name.")
    .max(40, "Keep category names under 40 characters."),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;

/** Comma-separated input to a clean, case-insensitively unique list. */
export function parseTags(raw: string): string[] {
  return dedupeTags(raw.split(","));
}

/** Trims, removes blanks, and keeps the first spelling of each tag. */
export function dedupeTags(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const tag = value.trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }

  return result.slice(0, 20);
}

/** Formats tags for the single text input used by the script form. */
export function formatTags(tags: string[]): string {
  return tags.join(", ");
}
