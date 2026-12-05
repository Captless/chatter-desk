import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { EmojiBar } from "./EmojiBar";

beforeEach(async () => {
  await db.emojiPins.clear();
});

function renderBar(onInsert: (emoji: string) => void) {
  return render(
    <ToastProvider>
      <EmojiBar onInsert={onInsert} />
    </ToastProvider>,
  );
}

async function enterEditMode(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Edit emoji list" }));
}

describe("EmojiBar", () => {
  it("shows pinned emojis and inserts on click", async () => {
    await db.emojiPins.bulkAdd([
      { id: "emo_1", emoji: "🔥", sortOrder: 1, createdAt: "2026-01-01T00:00:00.000Z" },
      { id: "emo_2", emoji: "💙", sortOrder: 2, createdAt: "2026-01-02T00:00:00.000Z" },
    ]);

    const onInsert = vi.fn();
    renderBar(onInsert);

    expect(await screen.findByRole("button", { name: "Insert 🔥" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Insert 💙" }));
    expect(onInsert).toHaveBeenCalledWith("💙");

    expect(screen.queryByRole("button", { name: "Remove 🔥" })).not.toBeInTheDocument();
  });

  it("pins an emoji from the edit-mode picker and keeps it open", async () => {
    const user = userEvent.setup();
    renderBar(vi.fn());

    await enterEditMode(user);
    await user.click(await screen.findByRole("button", { name: "Add emoji" }));

    // The full emoji set loads lazily, including the last group.
    expect(await screen.findByRole("heading", { name: "Flags" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Pin ✨" }));

    await waitFor(async () => {
      const pins = await db.emojiPins.toArray();
      expect(pins.map((pin) => pin.emoji)).toEqual(["✨"]);
    });
    expect(screen.getByRole("button", { name: "Insert ✨" })).toBeInTheDocument();
    expect(screen.queryByText(/No pinned emojis yet/)).not.toBeInTheDocument();

    // Pinning keeps the picker open; only an explicit close dismisses it.
    expect(screen.getByRole("dialog", { name: "Pick an emoji" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Pick an emoji" })).not.toBeInTheDocument();
  }, 15000);

  it("removes a pin while editing the list", async () => {
    await db.emojiPins.add({
      id: "emo_1",
      emoji: "🔥",
      sortOrder: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
    });

    const user = userEvent.setup();
    renderBar(vi.fn());

    await enterEditMode(user);
    await user.click(await screen.findByRole("button", { name: "Remove 🔥" }));

    await waitFor(async () => {
      expect(await db.emojiPins.count()).toBe(0);
    });
  });

  it("clears every pin from the edit mode", async () => {
    await db.emojiPins.bulkAdd([
      { id: "emo_1", emoji: "🔥", sortOrder: 1, createdAt: "2026-01-01T00:00:00.000Z" },
      { id: "emo_2", emoji: "💙", sortOrder: 2, createdAt: "2026-01-02T00:00:00.000Z" },
    ]);

    const user = userEvent.setup();
    renderBar(vi.fn());

    await enterEditMode(user);
    await user.click(screen.getByRole("button", { name: "Clear all" }));

    await waitFor(async () => {
      expect(await db.emojiPins.count()).toBe(0);
    });
    expect(screen.getByText(/No pinned emojis yet/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("button", { name: "Remove 🔥" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit emoji list" })).toBeInTheDocument();
  });

  it("reorders pins by dragging them in edit mode", async () => {
    await db.emojiPins.bulkAdd([
      { id: "emo_1", emoji: "🔥", sortOrder: 1, createdAt: "2026-01-01T00:00:00.000Z" },
      { id: "emo_2", emoji: "💙", sortOrder: 2, createdAt: "2026-01-02T00:00:00.000Z" },
    ]);

    const user = userEvent.setup();
    renderBar(vi.fn());

    await enterEditMode(user);

    const fireChip = screen.getByRole("button", { name: "Insert 🔥" }).parentElement!;
    const heartChip = screen.getByRole("button", { name: "Insert 💙" }).parentElement!;

    fireEvent.dragStart(heartChip, {
      dataTransfer: { effectAllowed: "", setData: vi.fn() },
    });

    // React applies the drag state between real drag events; wait for it here.
    await waitFor(() => {
      expect(heartChip.className).toContain("chipDragging");
    });

    // jsdom reports no pointer geometry, so the drop lands "before" the target:
    // dropping 💙 on 🔥 moves it in front of it.
    fireEvent.dragOver(fireChip);
    fireEvent.drop(fireChip, {
      dataTransfer: { dropEffect: "", getData: vi.fn() },
    });

    await waitFor(async () => {
      const pins = await db.emojiPins.orderBy("sortOrder").toArray();
      expect(pins.map((pin) => pin.emoji)).toEqual(["💙", "🔥"]);
    });
    expect(heartChip.className).not.toContain("chipDragging");
  });
});
