import { db } from "../../../lib/db/database";
import type { EmojiPin } from "../../../lib/db/schema";
import { createId } from "../../../lib/ids";
import { nowIso } from "../../../lib/dates";
import { AppError } from "../../../lib/errors";
import { runStorage } from "../../../lib/storage";

const MAX_EMOJI_LENGTH = 16;

/**
 * Pinned emojis are shared composer shortcuts, not script content: every
 * script editor shows the same saved list.
 */
export async function addEmojiPin(emoji: string): Promise<EmojiPin> {
  const value = emoji.trim();
  if (!value) throw new AppError("Add an emoji first.");
  if (value.length > MAX_EMOJI_LENGTH) {
    throw new AppError("That emoji is too long.");
  }

  return runStorage(async () => {
    const existing = await db.emojiPins.toArray();
    if (existing.some((pin) => pin.emoji === value)) {
      throw new AppError("That emoji is already pinned.");
    }

    const sortOrder =
      existing.reduce((highest, pin) => Math.max(highest, pin.sortOrder), 0) + 1;
    const pin: EmojiPin = {
      id: createId("emo"),
      emoji: value,
      sortOrder,
      createdAt: nowIso(),
    };
    await db.emojiPins.add(pin);
    return pin;
  }, "Could not pin that emoji. Browser storage may be unavailable.");
}

/**
 * Saves a full drag order for the pinned emojis. `orderedIds` must contain
 * every current pin exactly once; otherwise the list changed under the user.
 */
export async function reorderEmojiPins(orderedIds: string[]): Promise<void> {
  await runStorage(async () => {
    await db.transaction("rw", db.emojiPins, async () => {
      const pins = await db.emojiPins.toArray();
      const knownIds = new Set(pins.map((pin) => pin.id));
      const isComplete =
        orderedIds.length === pins.length && orderedIds.every((id) => knownIds.has(id));

      if (!isComplete) {
        throw new AppError("The emoji list changed. Try reordering again.");
      }

      await Promise.all(
        orderedIds.map((id, index) => db.emojiPins.update(id, { sortOrder: index })),
      );
    });
  }, "Could not save the emoji order.");
}

export async function removeEmojiPin(id: string): Promise<void> {
  await runStorage(async () => {
    await db.emojiPins.delete(id);
  }, "Could not remove that emoji. Browser storage may be unavailable.");
}

export async function clearEmojiPins(): Promise<void> {
  await runStorage(async () => {
    await db.emojiPins.clear();
  }, "Could not clear the pinned emojis. Browser storage may be unavailable.");
}
