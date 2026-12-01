export type IdPrefix = "scr" | "var" | "cat" | "fan" | "use" | "flw" | "stp" | "emo";

/**
 * Single source of stable record IDs. Prefixes make raw records readable
 * during debugging without carrying any domain meaning.
 */
export function createId(prefix: IdPrefix): string {
  return `${prefix}_${crypto.randomUUID()}`;
}
