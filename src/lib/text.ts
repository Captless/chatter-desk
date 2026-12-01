/** Collapses whitespace so matching is predictable across line breaks. */
export function normalizeForSearch(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function containsSearch(haystack: string, needle: string): boolean {
  const normalizedNeedle = normalizeForSearch(needle);
  if (!normalizedNeedle) return true;
  return normalizeForSearch(haystack).includes(normalizedNeedle);
}

/** First meaningful line of a script, trimmed for list display. */
export function deriveLabel(text: string, maxLength = 90): string {
  const firstLine =
    text
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "";
  const condensed = firstLine.replace(/\s+/g, " ");
  if (condensed.length <= maxLength) return condensed;
  return `${condensed.slice(0, maxLength).trimEnd()}…`;
}

export function truncate(value: string, maxLength = 160): string {
  const condensed = value.replace(/\s+/g, " ").trim();
  if (condensed.length <= maxLength) return condensed;
  return `${condensed.slice(0, maxLength).trimEnd()}…`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count.toLocaleString()} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}
