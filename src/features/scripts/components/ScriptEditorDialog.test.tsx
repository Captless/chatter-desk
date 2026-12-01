import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { ScriptEditorDialog } from "./ScriptEditorDialog";

beforeEach(async () => {
  await Promise.all([db.emojiPins.clear(), db.categories.clear()]);
});

function renderEditor() {
  return render(
    <ToastProvider>
      <ScriptEditorDialog script={null} onClose={() => {}} />
    </ToastProvider>,
  );
}

describe("ScriptEditorDialog emoji row", () => {
  it("inserts a pinned emoji into the script text", async () => {
    await db.emojiPins.add({
      id: "emo_1",
      emoji: "🔥",
      sortOrder: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const user = userEvent.setup();
    renderEditor();

    const text = await screen.findByRole("textbox", { name: /Script text/ });
    await user.type(text, "Hello ");
    await user.click(await screen.findByRole("button", { name: "Insert 🔥" }));

    await waitFor(() => {
      expect(text).toHaveValue("Hello 🔥");
    });
  });
});
