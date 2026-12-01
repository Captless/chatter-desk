export type LibrarySection = "scripts" | "fans" | "flows";

/** Destination after creating a record: the unfiltered list for that section. */
export function afterCreatePath(section: LibrarySection): string {
  return `/${section}`;
}
