import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { ScriptEditorDialog } from "./ScriptEditorDialog";

beforeEach(async () => {
  await Promise.all([db.emojiPins.clear(), db.categories.clear(), db.scripts.clear()]);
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

describe("ScriptEditorDialog category creation", () => {
  it("creates a category and selects it on the script form", async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole("button", { name: /New category/ }));
    await user.type(
      await screen.findByRole("textbox", { name: "New category name" }),
      "Warm",
    );
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "New category name" }),
      ).not.toBeInTheDocument(),
    );

    const [category] = await db.categories.toArray();
    expect(category?.name).toBe("Warm");
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Category/ })).toHaveValue(
        category?.id ?? "",
      ),
    );
  });

  it("keeps the script form open when creating a category inline", async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.type(
      await screen.findByRole("textbox", { name: /Script text/ }),
      "Unsaved message",
    );
    await user.click(screen.getByRole("button", { name: /New category/ }));
    await user.type(
      await screen.findByRole("textbox", { name: "New category name" }),
      "Warm",
    );
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(async () => expect(await db.categories.count()).toBe(1));
    expect(screen.getByRole("dialog", { name: "Add script" })).toBeInTheDocument();
    expect(await db.scripts.count()).toBe(0);
  });

  it("reports a duplicate category name without changing the selection", async () => {
    await db.categories.add({
      id: "cat_warm",
      name: "Warm",
      sortOrder: 0,
      status: "active",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });

    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole("button", { name: /New category/ }));
    await user.type(
      await screen.findByRole("textbox", { name: "New category name" }),
      "warm",
    );
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText(/already exists/i)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Category/ })).toHaveValue("");
  });
});
