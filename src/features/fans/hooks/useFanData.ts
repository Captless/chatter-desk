import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../../../lib/db/database";
import type { Fan } from "../../../lib/db/schema";

export function useAllFans(): Fan[] | undefined {
  return useLiveQuery(() => db.fans.toArray(), []);
}
