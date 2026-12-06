export type Theme = "light" | "dark";

const STORAGE_KEY = "chatter-desk-theme";

const LIGHT_THEME_COLOR = "#f4f2ee";
const DARK_THEME_COLOR = "#171916";

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** Reads saved preference, falling back to the system setting. */
export function getTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isTheme(stored)) return stored;
  } catch {
    // Storage may be unavailable; system preference still works.
  }

  if (typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export function setStoredTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Theme still applies for this session.
  }
}

/** Applies the theme before React mounts to avoid a flash of the wrong colors. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;

  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.content = theme === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  }
}
