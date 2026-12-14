# Changelog

## 2.7.1 — 2026-12-11
- Script text now uses Arial in every place it appears: script cards, detail,
  Quick Copy rows, editor preview, history, picker, and usage records.

## 2.7.0 — 2026-12-11
- Moved the pinned Add script button to the far right of the Scripts toolbar.
- Removed the X Clear button from the Scripts and Fans toolbars; use the
  category dropdown or the search field's own clear control instead.
- Adding a script inside a category filter now reuses the existing highlight
  and scroll-into-view behavior in that category view, and keeps the filter.

## 2.6.1 — 2026-12-11
- Fixed the Add script button rendering stray `\n` text by moving it into the
  sticky search toolbar, where it stays reachable while scrolling.
- Adding a script while a category filter is active now keeps that filter
  selected after the script is saved.

## 2.6.0 — 2026-12-11
- Added a persistent "Add script" button to the Scripts list view (when no specific filters are applied), improving discoverability and ease of script creation.

## 2.5.4 — 2026-12-11
- Removed the total script count label from Quick Copy, matching Scripts.

## 2.5.3 — 2026-12-11
- Removed the total script count label from the Scripts list. The Favorites and
  Archive view badges remain when those filters are active.

## 2.5.2 — 2026-12-11
- Removed the raised background highlight from Scripts category headings, so
  they match the flat headings in Quick Copy while staying opaque when pinned.

## 2.5.1 — 2026-12-11
- Fixed Scripts category headings so they stay directly below the sticky search
  bar while scrolling, including when the toolbar controls wrap on narrow
  screens.

## 2.5.0 — 2026-12-11
- The Scripts search/filter toolbar now stays pinned at the top while the page
  scrolls, like Quick Copy. The page title and the Categories/Add script actions
  scroll away normally.

## 2.4.0 — 2026-12-11
- Added a shared back-to-top button for long lists. It appears at the bottom
  right once a scrollable list is scrolled down, and works in both the script
  list and the main page scroll (Quick Copy and other pages).

## 2.3.0 — 2026-12-11
- Category manager now has a Delete action beside Archive. Deleting a category
  permanently removes it; its scripts move to No category and recorded history
  keeps the category name.

## 2.2.0 — 2026-12-11
- Category headings now stay visible while scrolling the Quick Copy and
  Scripts lists. In Quick Copy they sit directly below the sticky search bar,
  including when its controls wrap on narrow screens.

## 2.1.0 — 2026-12-11
- Hovering a script in the Record usage picker now shows the full text in a
  tooltip, so truncated entries can be identified before selecting one.

## 2.0.0 — 2026-12-11
- A script can now be recorded only once per fan. Already-used fans and
  scripts are disabled in usage recording and show a badge with the last-used
  date. The block is permanent: deleting a usage record does not re-enable the
  pair. With multiple fans, already-used fans are skipped and the rest are
  recorded. Existing pairs were backfilled during the database upgrade.
- Tightened spacing in the Scripts list and single-script detail view. Long
  script text stays fully visible.

## 1.7.0 — 2026-12-11
- Added a Delete fan button in the fan detail view with a confirmation dialog.
  Deleting a fan removes only their record; usage history stays and shows as
  "Unknown fan" in script history. Archived fans can be deleted too.

## 1.6.0 — 2026-12-11
- Quick Copy category filters are now a single dropdown using the same Select
  control as Scripts. Removed the scrolling chip row, its wheel handling, and
  its custom scrollbar. All filters (All categories, Favorites, categories,
  No category) remain available.

## 1.5.0 — 2026-12-08
- Mobile (≤640px): all action buttons collapse to icons only with 44px touch
  targets and preserved accessible names. Text-only actions gained icons so no
  button becomes blank. Applies across Quick Copy, Scripts, Flows, Fans, usage,
  settings, and dialogs.
- Quick Copy rows show the full script text instead of clamping to three lines.

## 1.4.1 — 2026-12-07
- Made every action button use the shared Button/IconButton hover and focus
  states. Copy, Record usage, Edit, Favorite, Archive, History, Delete, and the
  fan picker actions now highlight identically.
- Removed leftover bespoke action and copy-button styles.

## 1.4.0 — 2026-12-06
- Unified Copy actions across Scripts, Quick Copy, and sales flows into one shared
  ghost button with the same icon, label, and clipboard confirmation.
- Added a shared Script Picker with category filters, labels, and full message
  text to usage recording and the sales-flow step dialog.
- Unified Archive controls across Scripts, Fans, and Flows; detail views share
  the same Archive/Restore button style.

## 1.3.5 — 2026-12-06
- Fan detail: Archive/Restore are now visible buttons (like Flows), replacing the three-dot menu.
- Sales flow detail: Added Delete button with confirmation; removes the flow and all its steps (scripts are kept).

## 1.3.0 — 2026-12-06
- Quick Copy category chips now show a thin scrollbar and respond to the mouse
  wheel on desktop; touch swipe still works.
- Removed subcategories from script creation, editing, labels, and search.
  Tags are always visible in the script editor, and a database upgrade strips
  the retired field from existing records and older backups.
- Simplified usage recording: choose fans and the script only. The duplicated
  Message block, edit-before-record, custom-message, and note controls are gone.
- The chosen script shows its full text in the picker; long messages expand
  instead of being cut off.

## 2.5.4 — 2026-12-11

- Removed the total script count label from Quick Copy, matching Scripts.

## 2.5.3 — 2026-12-11

- Removed the total script count label from the Scripts list. The Favorites and
  Archive view badges remain when those filters are active.

## 2.5.2 — 2026-12-11

- Removed the raised background highlight from Scripts category headings, so
  they match the flat headings in Quick Copy while staying opaque when pinned.

## 2.5.1 — 2026-12-11

- Fixed Scripts category headings so they stay directly below the sticky search
  bar while scrolling, including when the toolbar controls wrap on narrow
  screens.

## 2.5.0 — 2026-12-11

- The Scripts search/filter toolbar now stays pinned at the top while the page
  scrolls, like Quick Copy. The page title and the Categories/Add script actions
  scroll away normally.

## 2.4.0 — 2026-12-11

- Added a shared back-to-top button for long lists. It appears at the bottom
  right once a scrollable list is scrolled down, and works in both the script
  list and the main page scroll (Quick Copy and other pages).

## 2.3.0 — 2026-12-11

- Category manager now has a Delete action beside Archive. Deleting a category
  permanently removes it; its scripts move to No category and recorded history
  keeps the category name.

## 2.2.0 — 2026-12-11

- Category headings now stay visible while scrolling the Quick Copy and
  Scripts lists. In Quick Copy they sit directly below the sticky search bar,
  including when its controls wrap on narrow screens.

## 2.1.0 — 2026-12-11

- Hovering a script in the Record usage picker now shows the full text in a
  tooltip, so truncated entries can be identified before selecting one.

## 2.0.0 — 2026-12-11

- A script can now be recorded only once per fan. Already-used fans and
  scripts are disabled in usage recording and show a badge with the last-used
  date. The block is permanent: deleting a usage record does not re-enable the
  pair. With multiple fans, already-used fans are skipped and the rest are
  recorded. Existing pairs were backfilled during the database upgrade.
- Tightened spacing in the Scripts list and single-script detail view. Long
  script text stays fully visible.

## 1.7.0 — 2026-12-11

- Added a Delete fan button in the fan detail view with a confirmation dialog.
  Deleting a fan removes only their record; usage history stays and shows as
  "Unknown fan" in script history. Archived fans can be deleted too.

## 1.6.0 — 2026-12-11

- Quick Copy category filters are now a single dropdown using the same Select
  control as Scripts. Removed the scrolling chip row, its wheel handling, and
  its custom scrollbar. All filters (All categories, Favorites, categories,
  No category) remain available.

## 1.5.0 — 2026-12-08

- Mobile (≤640px): all action buttons collapse to icons only with 44px touch
  targets and preserved accessible names. Text-only actions gained icons so no
  button becomes blank. Applies across Quick Copy, Scripts, Flows, Fans, usage,
  settings, and dialogs.
- Quick Copy rows show the full script text instead of clamping to three lines.

## 1.4.1 — 2026-12-07

- Made every action button use the shared Button/IconButton hover and focus
  states. Copy, Record usage, Edit, Favorite, Archive, History, Delete, and the
  fan picker actions now highlight identically.
- Removed leftover bespoke action and copy-button styles.

## 1.4.0 — 2026-12-06

- Unified Copy actions across Scripts, Quick Copy, and sales flows into one shared
  ghost button with the same icon, label, and clipboard confirmation.
- Added a shared Script Picker with category filters, labels, and full message
  text to usage recording and the sales-flow step dialog.
- Unified Archive controls across Scripts, Fans, and Flows; detail views share
  the same Archive/Restore button style.

## 1.3.5 — 2026-12-06

- Fan detail: Archive/Restore are now visible buttons (like Flows), replacing the three-dot menu.
- Sales flow detail: Added Delete button with confirmation; removes the flow and all its steps (scripts are kept).

## 1.3.0 — 2026-12-06

- Quick Copy category chips now show a thin scrollbar and respond to the mouse
  wheel on desktop; touch swipe still works.
- Removed subcategories from script creation, editing, labels, and search.
  Tags are always visible in the script editor, and a database upgrade strips
  the retired field from existing records and older backups.
- Simplified usage recording: choose fans and the script only. The duplicated
  Message block, edit-before-record, custom-message, and note controls are gone.
- The chosen script shows its full text in the picker; long messages expand
  instead of being cut off.

## 1.2.0 — 2026-12-06

- Unified the copy confirmation toast to "Message copied to clipboard." across
  Scripts, Quick Copy, and sales flows.
- Removed row numbers from Quick Copy; rows now show only text, labels, and copy
  state.
- Made Quick Copy category chips horizontally swipeable on touch devices.
- Added a sidebar theme toggle for light/dark mode with saved preference.

## 1.1.1 — 2026-12-05

- Swapped Fans and Flows in the sidebar; order is now Quick Copy, Scripts,
  Flows, Fans, Settings.
- Cleaned up sales flow step cards: removed the left rule beside script text and
  matched the Scripts/Quick Copy text size and weight for easier reading.

## 1.1.0 — 2026-12-05

- Added installable PWA shell with offline support and a Quick Copy page.
- Grouped scripts under category headings in Scripts and Quick Copy; rows show
  subcategory, tags, and favorite state.
- Simplified sales flow steps to one plain script text, a plain instruction, and
  a `Copy` action; removed the script editor links from flow steps.
- Fixed inline category creation in the script editor so it no longer submits
  the script form.
- Added Settings export/import for all local data with a replace-all confirmation.
- Pinned Node.js 22.12.0 for Cloudflare Pages builds.
- Matched script text weight across Quick Copy and sales flow steps.
- Refined mobile layout: larger touch targets, compact flows workspace, clearer
  archive control, and pointer-scoped scroll containment.
