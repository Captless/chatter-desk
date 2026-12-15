# Chatter Desk

A local-first web app for keeping a message script library, tracking which
scripts were sent to which fans, and reviewing that history later.

Installable as a PWA: it opens in its own window and works offline. All data
lives in IndexedDB in that browser. There is no account, backend, sync, or
telemetry.

## Requirements

- Node.js 22.12+
- npm 10+

Cloudflare Pages builds pin the same Node version via `.node-version` and
`engines.node` in `package.json`.

## Commands

```bash
npm install
npm run dev        # Start the Vite dev server
npm run build      # Typecheck and create a production build
npm run preview    # Serve the production build
npm run test       # Vitest in watch mode
npm run test:run   # Run the test suite once
npm run typecheck  # TypeScript project build check
npm run lint       # ESLint
npm run format     # Prettier
npm run icons      # Regenerate PWA icons from the palette
npm run worker:dev       # Run the sync Worker locally
npm run worker:typecheck # Typecheck the sync Worker
npm run worker:deploy    # Deploy the sync Worker
```

## Quick Copy

The `/quick` page is the clipboard-style workflow. Keep the installed app
snapped beside Infloww, then:

- Type to filter scripts (search covers text, tags, and category).
- Choose a filter from the Category dropdown to show Favorites, a category, or
  uncategorized scripts.
- Scripts are grouped under small category headings that stay visible while
  scrolling, just below the sticky search bar. Each row shows tags and favorite
  state without numbering.
- Press <kbd>Enter</kbd> to copy the first result.
- Click any row to copy that message. Rows show the full script text. Copying
  always confirms with the same "Message copied to clipboard." toast in every
  section.
- Press <kbd>/</kbd> to jump back to search; <kbd>Esc</kbd> clears it.
- Paste in Infloww with <kbd>Ctrl</kbd>+<kbd>V</kbd>.

The app cannot register a global hotkey or float on top of other windows —
that is a browser limitation. Snap the two windows side by side instead.

Mobile edge-swipe back is blocked where the browser exposes the Navigation API,
with a history guard as a fallback. Horizontal overscroll is contained on the
page; inner lists keep their own scrolling. OS-level gestures on browsers
without the Navigation API cannot be fully disabled from a web app.

In Scripts, the search and filter toolbar stays pinned while the page scrolls;
category headings pin directly below it. The **Add script** button sits at the
far right of that pinned toolbar. The category dropdown is the way to switch or
clear a category filter.

The script editor has a **New category** action beside the Category picker.
It creates and selects the category without leaving the script form. Tags use
a plain comma-separated input that is always visible; subcategories are gone.
Categories can be renamed, archived, or deleted. Deleting a category moves its
scripts to No category and keeps their usage history.

To record a use, choose one or more fans and the script you sent. The dialog
shows the chosen script's full text (long messages expand) with a **Change**
button; there is no separate Message box, edited-text option, custom message,
or record note. A script can be recorded only once per fan: already-used fans
and scripts are disabled and show the last-used date, and deleting a usage
record does not re-enable the pair. With multiple fans, used fans are skipped
and the rest are recorded. Hover a script result to see its full text before
choosing it.

Scripts and sales flow steps now show one plain script text, a simple optional
instruction, and a short `Copy` action. Flow steps do not open the script editor.
The Scripts list and single-script detail view use compact spacing; full script
text stays visible. Category headings in the Scripts list stay pinned while its
list scrolls. Long lists show a back-to-top button at the bottom right once
scrolled down; the same control appears on other scrolling pages such as Quick
Copy.
The sidebar order is Quick Copy, Scripts, Flows, Fans, Settings. Use the theme
button in the sidebar to switch between light and dark mode; the preference is
saved in this browser.

Shared UI primitives keep the sections consistent: every action button — Copy,
Record usage, Edit, Favorite, Archive, History, Delete, and picker actions —
uses the same Button/IconButton hover and focus states. On screens 640px wide or
narrower, action buttons show icons only with 44px touch targets; accessible
names stay the same. Archive controls use one toggle style in Scripts, Fans, and
Flows; script selection in usage recording and flow steps uses the same
searchable picker with category filters and labels.

## Settings and backups

Open `/settings` from the sidebar to export or import data:

- **Export backup** downloads one versioned JSON file with all eight local tables.
- **Import data** validates the file, then asks for confirmation before replacing
  the current library in one transaction. An invalid file changes nothing.
- **Device sync** pairs two devices with a one-time 8-character code. The joining
  device confirms the replacement and downloads a safety backup first, then both
  devices sync changes automatically while the app is open.
- Browsers cannot silently write files to disk, so exports are manual downloads.

## Device sync (optional Worker)

The sync controls need a small Cloudflare Worker; the rest of the app keeps
working without it.

1. Set `VITE_SYNC_URL` to the Worker URL (for example
   `http://localhost:8787` in development).
2. In `worker/wrangler.toml`, set `ALLOWED_ORIGINS` to the comma-separated
   origins that may call the Worker. Include the Pages URL in production.
3. Deploy with `npm run worker:deploy`.
4. Add the same `VITE_SYNC_URL` to the Cloudflare Pages build environment.

The Worker stores encrypted operations only. Pairing codes expire after 10
minutes, are single-use, and allow at most 5 retrieval attempts. A device
snapshot is copied during pairing; later changes flow both ways through the
sync room.

## Install

Serve the app over HTTPS (localhost also works for testing), then use the
browser's install option — Chrome/Edge: the install icon in the address bar or
the **Install app** button in the sidebar. The app then launches in a
standalone window and uses the same IndexedDB data as the site.

## Deploy (Cloudflare Pages)

Use the React (Vite) framework preset:

- Root directory: `/`
- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`
- Build environment: `NODE_VERSION=22.12.0` (`.node-version` and `engines.node`
  pin the same version)
- `public/_redirects` rewrites all routes to `index.html` for the client router.
- `*.pages.dev` provides HTTPS, so PWA installation works immediately.

The sync Worker is deployed separately with `npm run worker:deploy`; the Pages
build still only produces the static app in `dist`.

If a build fails with "unable to submit build job", recheck the pinned Node
version and read the full build log before retrying.

## Versioning

`package.json` is the source of truth for the app version; Settings displays it.
`CHANGELOG.md` records user-visible changes by version. `AGENTS.md` defines the
session rules: read both at session start, bump semver and add a changelog entry
for every implementation, fix, or push, and run all four checks before commit.

## Data

Data is tied to the browser origin. Clearing site data, changing ports in dev,
or moving from `localhost` to a hosted URL starts an empty library. Export a
backup from Settings before clearing data or switching origins.

## Scope

- Scripts with categories, tags, favorites, and archive.
- Fan directory with aliases, optional notes, and a Delete action that keeps
  recorded usage history.
- Usage records that preserve the exact text used, with two-way history and a
  permanent one-use-per-fan rule.
- Lightweight sales flows that reference scripts rather than copy their text.
- Installable PWA with offline support and a Quick Copy page.
- Optional encrypted device sync through a Cloudflare Worker.
- Local JSON export/import from Settings.

Deliberately excluded: messaging automation, integrations, AI generation,
accounts, cloud sync, automatic backups, analytics, global hotkeys, and OS-level
clipboard overlays.

## Structure

```
src/
  app/          shell, router, providers, install prompt
  components/   shared layout and UI primitives
  features/     scripts (incl. Quick Copy), fans, usage, flows, settings
  lib/          database, IDs, dates, clipboard, text helpers
  styles/       design tokens and global styles
public/
  icons/        generated PWA icons
  _redirects    Cloudflare Pages SPA fallback
scripts/
  generate-icons.mjs
worker/
  src/          sync API and Durable Objects
  wrangler.toml
```

Root files: `AGENTS.md` (version-control rules), `CHANGELOG.md`, `.node-version`.
