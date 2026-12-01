import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../../lib/db/database";
import {
  addEmojiPin,
  clearEmojiPins,
  removeEmojiPin,
  reorderEmojiPins,
} from "./emoji-service";

beforeEach(async () => {
  await db.emojiPins.clear();
});

describe("emoji service", () => {
  it("pins emojis in saved order", async () => {
    const first = await addEmojiPin("🔥");
    const second = await addEmojiPin("💙");

    expect(first.sortOrder).toBe(1);
    expect(second.sortOrder).toBe(2);

    const pins = await db.emojiPins.orderBy("sortOrder").toArray();
    expect(pins.map((pin) => pin.emoji)).toEqual(["🔥", "💙"]);
  });

  it("rejects empty, oversized, and duplicate pins", async () => {
    await expect(addEmojiPin("   ")).rejects.toThrow("Add an emoji first.");
    await expect(addEmojiPin("x".repeat(17))).rejects.toThrow("too long");

    await addEmojiPin("🔥");
    await expect(addEmojiPin(" 🔥 ")).rejects.toThrow("already pinned");
    expect(await db.emojiPins.count()).toBe(1);
  });

  it("removes a pin", async () => {
    const pin = await addEmojiPin("✨");
    await removeEmojiPin(pin.id);
    expect(await db.emojiPins.count()).toBe(0);
  });

  it("clears every pin", async () => {
    await addEmojiPin("🔥");
    await addEmojiPin("💙");

    await clearEmojiPins();

    expect(await db.emojiPins.count()).toBe(0);
  });

  it("saves a dragged pin order", async () => {
    const first = await addEmojiPin("🔥");
    const second = await addEmojiPin("💙");

    await reorderEmojiPins([second.id, first.id]);

    const pins = await db.emojiPins.orderBy("sortOrder").toArray();
    expect(pins.map((pin) => pin.emoji)).toEqual(["💙", "🔥"]);
  });

  it("rejects a stale drag order", async () => {
    const pin = await addEmojiPin("🔥");
    await expect(reorderEmojiPins(["emo_missing"])).rejects.toThrow(
      "The emoji list changed",
    );
    expect((await db.emojiPins.get(pin.id))?.sortOrder).toBe(1);
  });
});
