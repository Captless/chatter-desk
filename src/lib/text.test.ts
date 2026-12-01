import { describe, expect, it } from "vitest";
import { containsSearch, deriveLabel, normalizeForSearch, truncate } from "./text";

describe("text helpers", () => {
  it("normalizes case and surrounding or repeated whitespace", () => {
    expect(normalizeForSearch("  Night   Owl  ")).toBe("night owl");
  });

  it("matches a raw query case-insensitively across whitespace", () => {
    expect(containsSearch("Hey   there, NightOwl", "  HEY   THERE ")).toBe(true);
    expect(containsSearch("Hey there", "night owl")).toBe(false);
  });

  it("derives a label from the first non-empty line and truncates", () => {
    expect(deriveLabel("\n\n  First line  \nSecond line")).toBe("First line");
    expect(deriveLabel("abcdef", 3)).toBe("abc…");
    expect(truncate("  one   two  ", 7)).toBe("one two");
  });
});
