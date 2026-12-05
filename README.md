# Chatter Desk

A local-first web app for keeping a message script library, tracking which
scripts were sent to which fans, and reviewing that history later.

Installable as a PWA: it opens in its own window and works offline. All data
lives in IndexedDB in that browser. There is no account, backend, sync, or
telemetry.

## Requirements

- Node.js 22.12+
- npm 10+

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
```

## Quick Copy

The `/quick` page is the clipboard-style workflow. Keep the installed app
snapped beside Infloww, then:

- Type to filter scripts (search covers text, tags, subcategory, category).
- Tap a filter chip to show Favorites, a category, or uncategorized scripts.
- Each row shows its category, subcategory, tags, and favorite state.
- Press <kbd>Enter</kbd> to copy the first result.
- Click any row to copy that message.
- Press <kbd>/</kbd> to jump back to search; <kbd>Esc</kbd> clears it.
- Paste in Infloww with <kbd>Ctrl</kbd>+<kbd>V</kbd>.

The app cannot register a global hotkey or float on top of other windows —
that is a browser limitation. Snap the two windows side by side instead.

Mobile edge-swipe back is blocked where the browser exposes the Navigation API;
CSS overscroll containment covers scroll chaining. Browsers without either
cannot be fully controlled from a web app.

The script editor has a **New category** action beside the Category picker.
It creates and selects the category without leaving the script form.

## Install

Serve the app over HTTPS (localhost also works for testing), then use the
browser's install option — Chrome/Edge: the install icon in the address bar or
the **Install app** button in the sidebar. The app then launches in a
standalone window and uses the same IndexedDB data as the site.

## Deploy (Cloudflare Pages)

- Build command: `npm run build`
- Build output directory: `dist`
- `public/_redirects` rewrites all routes to `index.html` for the client router.
- `*.pages.dev` provides HTTPS, so PWA installation works immediately.

## Data

Data is tied to the browser origin. Clearing site data, changing ports in dev,
or moving from `localhost` to a hosted URL starts an empty library. The hosted
app is intended to start fresh.

## Scope

- Scripts with categories, tags, favorites, and archive.
- Fan directory with aliases and optional notes.
- Usage records that preserve the exact text used, with two-way history.
- Lightweight sales flows that reference scripts rather than copy their text.
- Installable PWA with offline support and a Quick Copy page.

Deliberately excluded: messaging automation, integrations, AI generation,
accounts, cloud sync, backups, analytics, global hotkeys, and OS-level
clipboard overlays.

## Structure

```
src/
  app/          shell, router, providers, install prompt
  components/   shared layout and UI primitives
  features/     scripts (incl. Quick Copy), fans, usage, flows
  lib/          database, IDs, dates, clipboard, text helpers
  styles/       design tokens and global styles
public/
  icons/        generated PWA icons
  _redirects    Cloudflare Pages SPA fallback
scripts/
  generate-icons.mjs
```
