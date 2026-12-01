import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../../lib/db/database";

/** Pinned emojis in saved order, for the script editor emoji row. */
export function useEmojiPins() {
  return useLiveQuery(async () => {
    const pins = await db.emojiPins.toArray();
    pins.sort(
      (a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt),
    );
    return pins;
  }, []);
}
