# Changelog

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
