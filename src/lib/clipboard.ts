/** Shared success copy so every copy action shows the same notification. */
export const COPY_SUCCESS_MESSAGE = "Message copied to clipboard.";

/**
 * Writes text to the clipboard. Falls back to a hidden textarea for
 * browsers that deny the async clipboard API.
 */
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to the legacy path.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();

  try {
    const copied = document.execCommand("copy");
    if (!copied) {
      throw new Error("The browser blocked the copy action.");
    }
  } finally {
    textarea.remove();
  }
}
