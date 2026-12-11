import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { CategoryManagerDialog } from "./CategoryManagerDialog";

const timestamp = "2026-01-01T12:00:00.000Z";

beforeEach(async () => {
  await Promise.all([
    db.categories.clear(),
    db.scripts.clear(),
    db.usageEvents.clear(),
    db.scriptFanUses.clear(),
    db.fans.clear(),
  ]);
  await db.categories.add({
    id: "cat_1",
    name: "Warm up",
    sortOrder: 0,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await db.scripts.add({
    id: "scr_1",
    text: "Hello",
    categoryId: "cat_1",
    tags: [],
    isFavorite: false,
    status: "active",
    sortOrder: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
});

function renderDialog() {
  render(
    <ToastProvider>
      <CategoryManagerDialog onClose={() => {}} />
    </ToastProvider>,
  );
}

describe("CategoryManagerDialog delete", () => {
  it("asks for confirmation, then deletes the category and keeps its scripts", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(await screen.findByRole("button", { name: "Delete Warm up" }));
    const dialog = screen.getByText("Delete this category?").closest("dialog");
    expect(dialog).not.toBeNull();
    await user.click(
      within(dialog as HTMLElement).getByRole("button", { name: "Delete category" }),
    );

    await waitFor(async () => expect(await db.categories.get("cat_1")).toBeUndefined());
    expect(await db.scripts.get("scr_1")).toMatchObject({ categoryId: null });
    expect(await screen.findByText(/deleted\. Its scripts moved to No category/)).toBeInTheDocument();
  });

  it("keeps the category when the deletion is cancelled", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(await screen.findByRole("button", { name: "Delete Warm up" }));
    const dialog = screen.getByText("Delete this category?").closest("dialog");
    await user.click(within(dialog as HTMLElement).getByRole("button", { name: "Cancel" }));

    expect(await db.categories.get("cat_1")).toBeTruthy();
  });
});
