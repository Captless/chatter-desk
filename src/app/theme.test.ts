import { beforeEach, describe, expect, it } from "vitest";
import { applyTheme, getTheme, setStoredTheme } from "./theme";

describe("theme", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it("defaults to light when nothing is stored", () => {
    expect(getTheme()).toBe("light");
  });

  it("reads the stored preference", () => {
    setStoredTheme("dark");
    expect(getTheme()).toBe("dark");
  });

  it("applies the theme to the document root", () => {
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");

    applyTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
