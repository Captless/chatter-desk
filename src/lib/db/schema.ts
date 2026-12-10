export type RecordStatus = "active" | "archived";

export type UsageType = "original" | "edited" | "custom";

export type Script = {
  id: string;
  text: string;
  categoryId: string | null;
  tags: string[];
  isFavorite: boolean;
  status: RecordStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type Category = {
  id: string;
  name: string;
  sortOrder: number;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
};

export type Fan = {
  id: string;
  displayName: string;
  note: string | null;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
};

export type UsageEvent = {
  id: string;
  fanId: string;
  scriptId: string | null;
  categoryId: string | null;
  categoryName: string | null;
  usageType: UsageType;
  textSnapshot: string;
  usedAt: string;
  note: string | null;
};

/** Permanent one-use-per-pair marker; survives deletion of the usage event. */
export type ScriptFanUse = {
  id: string;
  fanId: string;
  scriptId: string;
  firstUsedAt: string;
  lastUsedAt: string;
};

export type SalesFlow = {
  id: string;
  name: string;
  description: string | null;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
};

export type SalesFlowStep = {
  id: string;
  flowId: string;
  order: number;
  scriptId: string;
  instruction: string | null;
};

export type EmojiPin = {
  id: string;
  emoji: string;
  sortOrder: number;
  createdAt: string;
};
