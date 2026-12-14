export const DB_NAME = "chatter-desk";

/**
 * Dexie indexes only, not the full record shape.
 * Schema changes must add a new version in database.ts rather than editing
 * this constant in place.
 */
export const SCHEMA_V1 = {
  scripts: "id, categoryId, status, isFavorite, updatedAt",
  variations: "id, scriptId, status, [scriptId+status], updatedAt",
  categories: "id, status, sortOrder, name",
  fans: "id, displayName, status, updatedAt",
  usageEvents: "id, fanId, scriptId, usedAt, usageType, [scriptId+usedAt], [fanId+usedAt]",
  flows: "id, status, updatedAt",
  flowSteps: "id, flowId, order, [flowId+order]",
} as const;

/**
 * Versions were removed deliberately. Dexie drops a store when its schema is
 * explicitly set to null. Usage/flow records also lose their version links.
 */
export const SCHEMA_V2 = {
  scripts: "id, categoryId, status, isFavorite, updatedAt",
  variations: null,
  categories: "id, status, sortOrder, name",
  fans: "id, displayName, status, updatedAt",
  usageEvents: "id, fanId, scriptId, usedAt, usageType, [scriptId+usedAt], [fanId+usedAt]",
  flows: "id, status, updatedAt",
  flowSteps: "id, flowId, order, [flowId+order]",
} as const;

/**
 * Scripts are ordered inside their category. New databases start with no
 * categories; the older default set is no longer seeded.
 */
export const SCHEMA_V3 = {
  scripts: "id, categoryId, status, isFavorite, updatedAt, [categoryId+sortOrder]",
  variations: null,
  categories: "id, status, sortOrder, name",
  fans: "id, displayName, status, updatedAt",
  usageEvents: "id, fanId, scriptId, usedAt, usageType, [scriptId+usedAt], [fanId+usedAt]",
  flows: "id, status, updatedAt",
  flowSteps: "id, flowId, order, [flowId+order]",
} as const;

/**
 * Manual script ordering was removed. Scripts are listed oldest first by
 * `createdAt`; the now-unused `sortOrder` field is deleted during upgrade.
 */
export const SCHEMA_V4 = {
  scripts: "id, categoryId, status, isFavorite, createdAt, updatedAt",
  variations: null,
  categories: "id, status, sortOrder, name",
  fans: "id, displayName, status, updatedAt",
  usageEvents: "id, fanId, scriptId, usedAt, usageType, [scriptId+usedAt], [fanId+usedAt]",
  flows: "id, status, updatedAt",
  flowSteps: "id, flowId, order, [flowId+order]",
} as const;

/**
 * Pinned emojis are a small composer preference: one row per saved emoji so the
 * script editor can offer them while typing.
 */
export const SCHEMA_V6 = {
  scripts:
    "id, categoryId, status, isFavorite, createdAt, updatedAt, [categoryId+sortOrder]",
  variations: null,
  categories: "id, status, sortOrder, name",
  fans: "id, displayName, status, updatedAt",
  usageEvents: "id, fanId, scriptId, usedAt, usageType, [scriptId+usedAt], [fanId+usedAt]",
  flows: "id, status, updatedAt",
  flowSteps: "id, flowId, order, [flowId+order]",
  emojiPins: "id, sortOrder",
} as const;

/**
 * Scripts have a manual order again inside each category. The upgrade backfills
 * it oldest-first, so the default view is unchanged until the user reorders.
 */
export const SCHEMA_V5 = {
  scripts:
    "id, categoryId, status, isFavorite, createdAt, updatedAt, [categoryId+sortOrder]",
  variations: null,
  categories: "id, status, sortOrder, name",
  fans: "id, displayName, status, updatedAt",
  usageEvents: "id, fanId, scriptId, usedAt, usageType, [scriptId+usedAt], [fanId+usedAt]",
  flows: "id, status, updatedAt",
  flowSteps: "id, flowId, order, [flowId+order]",
} as const;

/**
 * Subcategories were removed. The store schema is unchanged; the upgrade
 * strips the retired field from existing scripts instead of deleting data.
 */
export const SCHEMA_V7 = {
  scripts:
    "id, categoryId, status, isFavorite, createdAt, updatedAt, [categoryId+sortOrder]",
  variations: null,
  categories: "id, status, sortOrder, name",
  fans: "id, displayName, status, updatedAt",
  usageEvents: "id, fanId, scriptId, usedAt, usageType, [scriptId+usedAt], [fanId+usedAt]",
  flows: "id, status, updatedAt",
  flowSteps: "id, flowId, order, [flowId+order]",
  emojiPins: "id, sortOrder",
} as const;

/**
 * A script can be recorded once per fan. The marker table outlives the usage
 * event so deleting history never makes the pair recordable again.
 */
export const SCHEMA_V8 = {
  scripts:
    "id, categoryId, status, isFavorite, createdAt, updatedAt, [categoryId+sortOrder]",
  variations: null,
  categories: "id, status, sortOrder, name",
  fans: "id, displayName, status, updatedAt",
  usageEvents: "id, fanId, scriptId, usedAt, usageType, [scriptId+usedAt], [fanId+usedAt]",
  scriptFanUses: "id, fanId, scriptId, [fanId+scriptId], firstUsedAt, lastUsedAt",
  flows: "id, status, updatedAt",
  flowSteps: "id, flowId, order, [flowId+order]",
  emojiPins: "id, sortOrder",
} as const;

/** Device pairing state, the change shadow, and the pending operation outbox. */
export const SCHEMA_V9 = {
  ...SCHEMA_V8,
  syncState: "id",
  syncShadow: "id, table, deleted",
  syncOps: "id, pending, createdAt",
} as const;
