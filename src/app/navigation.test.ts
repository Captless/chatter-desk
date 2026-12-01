import { describe, expect, it } from "vitest";
import { afterCreatePath } from "./navigation";

describe("afterCreatePath", () => {
  it.each(["scripts", "fans", "flows"] as const)(
    "returns the unfiltered %s list",
    (section) => {
      const path = afterCreatePath(section);
      expect(path).toBe(`/${section}`);
      expect(path).not.toContain("?");
    },
  );
});
