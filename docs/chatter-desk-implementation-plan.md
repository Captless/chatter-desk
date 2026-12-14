# Chatter Desk --- Complete Implementation Plan

> **Status:** Superseded. This is the original greenfield build plan. Current
> behavior is documented in [README.md](../README.md) and
> [CHANGELOG.md](../CHANGELOG.md).

**Document status:** Historical greenfield build specification\
**Initial target:** Desktop-first local web application\
**Implementation approach:** Build in verified phases; do not generate
the whole application in one uncontrolled pass.

---

## 1. Mission and Product Boundaries

Build **Chatter Desk**, a minimalist local web application for
organizing scripts and variations, recording which scripts have been
used with which fans, and quickly reviewing usage history.

The main workflow is:

1.  Find or create a script.
2.  Select a script or variation.
3.  Identify the fan after manually sending the message in the external
    platform.
4.  Record what was actually used.
5.  Later, open either the script or fan and search their connected
    history.

This is a reference and record-keeping tool. It is not an automated
chatter bot.

### In scope

- Script library with categories, optional subcategories/tags,
  variations, favorites, search, and archive.
- Fan directory with searchable aliases/internal identifiers.
- Two-way script-to-fan and fan-to-script usage history.
- Usage events that preserve the actual message text used.
- Lightweight, manual sales flows referencing existing scripts.
- Minimal settings only when they serve a concrete need.
- Local browser persistence.
- Consistent desktop UI and basic responsive behavior for resized
  desktop windows.
- Tests, type checking, linting, and production build.

### Explicitly out of scope for the initial version

- PWA installation or service-worker work (added later as a separate
  follow-up; see README).
- Backend, accounts, remote database, cloud sync, or telemetry.
- Backup/restore screens or backup settings.
- Automatic messaging, browser automation, scraping, or unapproved
  Infloww integration.
- AI-generated replies or an AI chat interface.
- Payment, subscription, team collaboration, permissions, or
  multi-user support.
- Storing full private conversations, sensitive fan details, or media
  files.
- Premature fuzzy matching, recommendation engines, or analytics
  dashboards.

Do not add out-of-scope features "for future readiness." Keep the
architecture easy to extend without implementing speculative
abstractions.

---

## 2. Required Technical Stack

Use the following initial stack unless a documented incompatibility
makes a specific choice impossible:

- **React + TypeScript** for the UI.
- **Vite** for development and production builds.
- **React Router** for explicit page navigation.
- **Dexie + IndexedDB** for local structured persistence and indexed
  queries.
- **Zod** for validating form input and any imported/runtime data that
  crosses a trust boundary.
- **Vitest** for unit and integration tests.
- **React Testing Library** for user-facing component tests.
- **Lucide React** for a restrained, consistent icon set.
- **CSS Modules or one consistent CSS approach** for styling, with
  centralized design tokens. Prefer CSS Modules for feature-specific
  styling unless a project-wide utility framework is deliberately
  chosen at initialization.

Use current stable compatible versions and commit the package lockfile.
Do not add a global state library, a form library, a component library,
a backend SDK, an AI SDK, or a data-fetching library without a
demonstrated need. Local IndexedDB is the data source; there is no
remote data-fetching layer.

### Setup requirements

Create the project in the empty current folder. Do not create a nested
duplicate project directory. Add: - A valid `package.json` with clear
scripts. - TypeScript configuration with strict checks enabled. - Vite
configuration. - Test configuration. - Lint/format configuration
consistent with the chosen tooling. - A concise `README.md` with setup,
development, test, and build commands.

Recommended scripts: `dev`, `build`, `preview`, `test`, `test:run`,
`typecheck`, and `lint`. Ensure every documented command exists and
works.

---

## 3. Architecture and Code Organization

Use a **small feature-oriented architecture**. Keep UI, domain rules,
and database operations separate, but do not introduce a framework of
abstractions around simple CRUD operations.

Suggested structure:

```text
/
  package.json
  package-lock.json
  index.html
  vite.config.ts
  tsconfig*.json
  eslint.config.*
  README.md
  src/
    app/
      App.tsx
      router.tsx
      AppShell.tsx
    components/
      ui/
        Button.tsx
        IconButton.tsx
        Input.tsx
        Textarea.tsx
        Select.tsx
        Dialog.tsx
        ConfirmDialog.tsx
        ToastProvider.tsx
        Badge.tsx
        EmptyState.tsx
        SearchField.tsx
      layout/
        PageHeader.tsx
        Sidebar.tsx
    features/
      scripts/
        pages/
        components/
        hooks/
        services/
        schemas.ts
        types.ts
      fans/
        pages/
        components/
        hooks/
        services/
        schemas.ts
        types.ts
      usage/
        components/
        services/
        schemas.ts
        types.ts
      flows/
        pages/
        components/
        services/
        schemas.ts
        types.ts
      settings/
        pages/
        components/
    lib/
      db/
        database.ts
        schema.ts
        migrations.ts
      clipboard.ts
      dates.ts
      ids.ts
    styles/
      tokens.css
      global.css
    test/
      setup.ts
```

This is a guide, not a demand to create empty folders or a separate file
for every small function. Create only modules that have real
responsibilities. Keep feature-specific types and logic in their feature
folder. Promote code to `components/ui` only when it is genuinely
shared.

### Dependency direction

- `app` composes pages and the application shell.
- Feature UI calls feature services/hooks.
- Feature services coordinate business operations and database
  transactions.
- The database module owns the Dexie instance, schema, indexes, and
  migrations.
- Shared UI components do not import feature-specific business logic.
- Feature modules may use shared UI and `lib` utilities.
- Avoid circular dependencies and direct database writes scattered
  throughout UI components.

### State conventions

- IndexedDB is the source of truth for persistent application data.
- Keep transient UI state (open dialogs, current selection, temporary
  form text) in the nearest owning component or a small feature hook.
- Use Dexie live queries or another simple Dexie-supported
  subscription pattern for data that should update when records
  change.
- Do not mirror the entire database in React global state.
- Do not store derived values when they can be calculated reliably
  from source data.
- Use memoization only where there is a measured or obvious need, not
  by default.

### General code rules

- Enable TypeScript strict mode; avoid `any` and broad type
  assertions.
- Give entities stable IDs, explicit types, and predictable names.
- Keep functions focused and side effects explicit.
- Use shared validation schemas where the same input is validated in
  multiple places.
- Keep error handling consistent and user-visible.
- Avoid giant files, generated boilerplate, duplicate helpers, dead
  code, unused dependencies, unnecessary context providers, and
  speculative plugin systems.
- Do not put application source code or generated feature files in the
  repository root.
- Do not add documentation files beyond the useful root README and
  this external implementation plan unless an actual need appears.

---

## 4. Data Model and Integrity Rules

Use Dexie/IndexedDB. Define TypeScript types and database indexes
deliberately. IDs should be stable strings generated through one shared
ID utility. Use ISO timestamps or numeric epoch timestamps consistently;
choose one representation and use it everywhere. UTC ISO strings are
recommended for persisted timestamps, with local formatting in the UI.

The following are logical entity contracts; adapt field names
consistently during implementation.

### 4.1 Script

```ts
type Script = {
  id: string;
  text: string;
  categoryId: string | null;
  subcategory?: string | null;
  tags: string[];
  isFavorite: boolean;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
};
```

No required title or purpose field. The main text is the primary
content. If a compact label is displayed, derive it from the first
meaningful line or a truncated text preview. Do not persist a redundant
title unless a real use case is demonstrated.

### 4.2 Variation

```ts
type ScriptVariation = {
  id: string;
  scriptId: string;
  text: string;
  createdAt: string;
  updatedAt: string;
  status: "active" | "archived";
};
```

A variation belongs to one script. Variation IDs remain stable when text
is edited. Do not store copies of parent script metadata in variation
records.

### 4.3 Category

```ts
type Category = {
  id: string;
  name: string;
  sortOrder: number;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
};
```

Seed a small editable set of sensible categories only if useful for the
initial experience. Avoid imposing an elaborate default taxonomy.
Prevent duplicate category names after trimming and case normalization.
Do not silently delete categories that are referenced by scripts;
require reassignment or archive the category.

### 4.4 Fan

```ts
type Fan = {
  id: string;
  displayName: string;
  note?: string;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
};
```

Use a nickname or internal identifier. Do not require legal names,
platform IDs, or sensitive information. Treat notes as optional and
discourage storing private or sensitive details in the UI.

### 4.5 Usage event

```ts
type UsageEvent = {
  id: string;
  fanId: string;
  scriptId: string | null;
  variationId: string | null;
  usageType: "original" | "edited" | "custom";
  textSnapshot: string;
  usedAt: string;
  note?: string;
};
```

Rules: - `textSnapshot` is the exact final text the user says they
used. - For `original`, snapshot the selected script or variation text
at the time of recording. - For `edited`, snapshot the final edited
text. - For `custom`, snapshot the custom text; `scriptId` and
`variationId` are null. - If a variation is selected, it must belong to
the selected script. - `variationId` is null when the base script itself
was used. - `scriptId` is null only for a custom message not associated
with a library script. - A usage event is created only through an
explicit "Record as used" action, after the user manually sends the
message externally. - Copying a script never creates a usage event. -
Never retroactively update `textSnapshot` when the source script or
variation changes.

The system cannot independently verify whether a message was sent. Make
the user action explicit and do not label copied text as sent.

### 4.6 Sales flow

```ts
type SalesFlow = {
  id: string;
  name: string;
  description?: string;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
};

type SalesFlowStep = {
  id: string;
  flowId: string;
  order: number;
  scriptId: string;
  variationId: string | null;
  instruction?: string;
};
```

Flow steps reference scripts/variations by ID. Do not duplicate their
text into flow records. Resolve current script text for display, and
visibly mark an archived or unavailable reference. Flows are manual
guides, not automatic sequences.

### 4.7 Settings

Do not create a settings table unless an actual persistent preference is
implemented. Do not build backup controls.

### 4.8 Indexes and queries

Index fields used for lookups: - Script category/status/favorite as
needed. - Variation `scriptId` and status. - Fan display name and status
as supported by IndexedDB/Dexie query capabilities. - Usage event
`fanId`, `scriptId`, `usedAt`, and relevant compound indexes. - Flow
status and step `flowId`/`order`.

Confirm actual query patterns before adding compound indexes. IndexedDB
indexes are not equivalent to a full-text search engine; use indexed
filtering where possible and bounded in-memory text filtering when
appropriate.

### 4.9 Deletion and archive policy

Prefer archive over permanent deletion for scripts, variations,
categories, and fans that have usage history or are referenced by flows.

- Archiving a script or variation must not remove historical usage
  events.
- Archiving a fan must not remove their history.
- Archived records should be hidden from default active lists but
  available through an archive filter or detail link.
- Historical events must remain readable even if a source entity is
  archived.
- Do not hard-delete an entity with usage history or flow references
  through normal UI actions.
- If permanent deletion of an unreferenced record is supported, use an
  explicit confirmation and ensure no dangling references remain.
- If an entity is referenced, require the user to resolve references
  or archive it.
- Correcting an erroneous usage event should be an explicit action
  with confirmation where appropriate. Deleting one event must not
  cascade-delete its script or fan.
- Never silently cascade-delete historical records.

### 4.10 Transactions and failure behavior

Use Dexie transactions for operations that must remain consistent across
related records. For example, a usage event should not be saved in a
partially valid state. Validate relationships before saving. On
persistence failure, show an actionable error and keep recoverable form
input where possible. Never show success before the database operation
succeeds.

---

## 5. Main Navigation and Screen Specifications

Use a stable desktop application shell with a left sidebar and a main
content area.

Primary navigation: 1. Scripts 2. Fans 3. Sales Flows 4. Settings, only
if implemented

Show the app name and active navigation state. Avoid adding dashboard
pages, analytics cards, or secondary navigation without a clear workflow
benefit.

### 5.1 Scripts page

Purpose: find and manage scripts quickly.

Layout: - Page header with "Scripts" and one primary "Add script"
action. - Search field. - Compact category/filter controls. - Optional
favorite and archived filters. - Script list with concise text preview,
category, variation count, and favorite state. - No oversized decorative
cards. - A split-pane detail/editor layout is acceptable on desktop if
it improves browsing and keeps navigation context.

Interactions: - Search text and relevant metadata. - Filter by
category/status/favorites. - Open script details. - Copy base text or a
chosen variation. - Edit/archive/favorite. - Add/edit/archive
variations. - Open the script's usage history.

Empty states must explain the next useful action without excessive
prose.

### 5.2 Script create/edit dialog

Keep this flow compact: 1. Main text field. 2. Category selection. 3.
Optional tags or subcategory behind a lightweight "More options"
disclosure. 4. Save/cancel actions.

Do not require title or purpose. Validate that the main text is not
blank after trimming. Preserve entered content if saving fails.

For adding a variation: - Start from the parent script's detail view. -
Show the parent script label/text preview. - Enter variation text. -
Save or cancel. - Do not create a new independent script by accident.

For fast paste-first entry, the user can enter/paste text first, then
choose either "Save as new script" or "Add as variation" and select a
parent script. Avoid forcing the user to decide the record type before
they have entered the content.

### 5.3 Script detail and history view

Must show: - Script text. - Category and optional metadata. -
Variations. - Actions: copy, edit, favorite, archive, add variation. -
Usage-history section.

History rows should show: - Fan alias. - Date/time. - Base script or
variation label. - Usage type. - A compact snapshot preview.

Provide a search field that filters the fans associated with this
script, and optionally filter by usage type/date if useful. Clicking a
fan opens that fan's detail page. Multiple uses with the same fan should
remain distinct events; do not collapse them into one event.

If there are no events, show a clear empty state. Do not imply the
script was never used outside this application; say no usage has been
recorded.

### 5.4 Fans page

Purpose: locate a fan and inspect prior recorded usage.

Layout: - Page header with "Fans" and "Add fan". - Search field. -
Active/archive filter. - Compact list or table with display name, last
recorded usage, and event count if inexpensive to query. - Avoid
exposing notes in list rows by default.

Interactions: - Search by display name/alias. - Create/edit/archive a
fan. - Open fan detail. - Do not merge records automatically based on
similar names.

### 5.5 Fan detail and usage history

Must show: - Fan alias. - Optional note, clearly marked as optional. -
Archive/edit actions. - Searchable usage history.

History rows show: - Date/time. - Script name/derived label or "Custom
message". - Variation, if applicable. - Usage type. - Exact snapshot
accessible through a detail/expand action.

Allow filtering/searching by script text/label where practical. Clicking
a script-linked event opens its script; custom events remain viewable
without a script link.

Do not assume the fan has never received a message simply because no
event exists. Use "No usage recorded in this app."

### 5.6 Record usage interaction

Provide a consistent, focused dialog or panel accessible from a
script/variation detail and from a general "Record usage" action where
useful.

Workflow: 1. Select an existing fan or create a new fan alias inline. 2.
Confirm the selected script and variation, if any. 3. Choose usage
type: - Original: use the selected source text unchanged. - Edited:
allow the final text to be edited before recording. - Custom: enter a
custom message, optionally linked to a script only if the user
explicitly chooses that association. 4. Show the final text snapshot. 5.
Confirm "Record as used". 6. Save the event and show success only after
persistence succeeds.

Important behavior: - For original use, final snapshot equals the
selected source text. - For edited use, final snapshot equals the exact
final edited field. - For custom use, source IDs are null unless the
user explicitly associates it with a script. - Do not send or paste
messages into another application. - Do not auto-record when copying. -
Avoid redundant steps: if launched from a specific script/variation,
preselect it. - If the user cancels, do not create an event. - Prevent
accidental duplicate submissions while a save is in progress.

### 5.7 Sales Flows page

Keep this feature deliberately lightweight and implement it only after
scripts, fans, and history work correctly.

- List active flows with name and step count.
- Create/edit/archive a flow.
- Add steps by selecting an existing script and optional variation.
- Reorder steps.
- Show current referenced text and a clear link to the source script.
- Allow a brief instruction per step if useful.
- Show an understandable unavailable/archived reference state.
- No automatic progression, message sending, or duplicated script
  text.

### 5.8 Settings

Do not add a settings page just to fill the navigation. If no real
preferences exist, omit Settings entirely in the first release.

No backup/restore UI, account configuration, cloud settings, or AI
settings.

---

## 6. Search Behavior

Search is a core workflow, not a cosmetic input.

### Script search

Search the main script text, variation text if practical, tags,
category, and derived label. Clearly distinguish a script result from a
variation match.

### Fan search

Search fan display names/aliases. Normalize leading/trailing whitespace
and compare case-insensitively. Do not auto-merge similar results.

### Script history search

Search fans associated with the selected script and show only matching
history events/fans. Preserve multiple usage events per fan.

### Fan history search

Search script labels/text snapshots and show matching usage events. Keep
the original event metadata intact.

### Search UX

- Debounce only if measured result volume warrants it.
- Provide an obvious clear action.
- Show a useful no-results state distinct from an empty library.
- Keep filter state predictable when navigating between list and
  detail views.
- Avoid adding a full-text search dependency before basic search has
  been tested with realistic data.
- Use stable sorting: newest usage first for histories; sensible
  consistent ordering for scripts/fans.

---

## 7. Visual Design System

Create the design system before building all screens. All pages must use
it.

### Design direction

Minimalist, restrained, practical, and desktop-oriented. Prioritize
information clarity and low-friction repeated use. Do not use generic
AI-generated dashboard styling.

### Tokens

Define centralized tokens for: - Background, surface, elevated surface,
text, muted text, border, primary accent, focus, success, warning, and
destructive states. - Font family, font sizes, line heights, font
weights. - Spacing scale. - Border radii. - Shadows. - Control
heights. - Transition durations.

Use a neutral base palette with one restrained accent. Reserve semantic
colors for meaningful statuses. Maintain adequate contrast and visible
keyboard focus.

### Component consistency

Shared UI components must define the approved variants and behavior: -
Buttons: primary, secondary, subtle/ghost, destructive, and icon-only
where needed. - Inputs and textareas: consistent height, padding,
labels, help/error treatment, focus, disabled state. - Dialogs:
consistent width options, title/action alignment, escape handling, focus
management, and backdrop behavior. - Confirmation dialogs: use only for
consequential actions, not every minor interaction. - Badges: small and
restrained. - Toasts: consistent placement, duration, and wording. -
Empty/loading/error states: reusable patterns. - List/table rows:
consistent density, hover, selected state, and keyboard behavior.

Do not invent local colors, spacing, or button styles in individual
features. Extend the system only through an intentional shared change.

### Interaction details

- Prefer subtle transitions, not decorative motion.
- Every interactive element needs hover, focus, active, disabled, and
  where applicable loading states.
- Dialogs must close through explicit controls and Escape where safe;
  do not lose unsaved form text silently.
- Destructive actions must be visually distinct and clearly named.
- Keep headings concise. Avoid duplicate page titles, explanatory
  paragraphs that restate labels, and excessive card nesting.
- Icons should communicate an action or status, use consistent
  size/stroke, and have accessible labels when icon-only.

### Accessibility

- Use semantic HTML and proper labels.
- All core workflows must be keyboard-operable.
- Maintain visible focus indicators.
- Use accessible dialog semantics and manage focus on open/close.
- Do not rely on color alone to convey status.
- Provide meaningful accessible names for icon-only controls.
- Respect reduced-motion preferences.

---

## 8. Local Data, Privacy, and Reliability

- All script text, fan aliases, notes, and usage history remain in the
  local browser database.
- No analytics, telemetry, remote content upload, or network requests
  that transmit user data.
- No full private chat storage or sensitive personal details.
- Use clear UI copy that this is local browser storage.
- Local data can be lost if the browser profile/site data is cleared
  or the origin changes. Do not imply data is recoverable.
- Since backup functionality is explicitly excluded, do not add backup
  controls or a hidden backup system.
- Handle IndexedDB unavailable/quota/transaction errors with clear
  messaging and preserve unsaved form data when possible.
- Never silently discard a failed write.
- No secrets or API keys are needed; do not introduce environment
  variables for nonexistent services.

---

## 9. Performance Requirements

The application is a local CRUD and search tool. Optimize for
predictable, simple behavior rather than premature engineering.

- Use indexed queries for relationships and filters where appropriate.
- Fetch only the data needed for the active view when possible.
- Avoid querying all usage history repeatedly from every component.
- Do not duplicate the database in a global state store.
- Keep list rows and dialogs reasonably lightweight.
- Avoid unnecessary animation libraries, chart libraries, virtual
  scrolling libraries, and complex caching.
- Use pagination or bounded rendering only if realistic data volume
  requires it.
- Measure before introducing memoization or more complex optimization.
- Ensure no runaway live queries, subscriptions, event listeners, or
  stale state updates.

A reasonable initial validation dataset is 500 scripts, 2,000
variations, 500 fans, and 10,000 usage events. This is a test target,
not a requirement to seed production data. Common searches and history
views should remain responsive on a typical desktop. If performance is
poor, identify and fix the measured bottleneck rather than adding
arbitrary libraries.

---

## 10. Implementation Phases and Gates

Do not implement all phases at once. Complete each phase, run its
checks, and summarize what changed before moving on.

### Phase 1 --- Project foundation and design system

Deliver: - Working Vite React TypeScript app in the current empty
folder. - Strict TypeScript and consistent lint/format/test
configuration. - Router and application shell. - Centralized design
tokens and global styles. - Sidebar, page header, and foundational UI
primitives. - Dexie database module, schema, indexes, and initial
migration strategy. - README with verified commands.

Gate: - Development server starts. - Typecheck, lint, tests, and
production build pass. - No empty placeholder feature tree or unused
dependencies. - UI primitives visibly follow one design system.

### Phase 2 --- Script library and variations

Deliver: - Script list/search/filter. - Category selection and
management. - Script create/edit/archive/favorite. - Variation CRUD and
archive. - Compact paste-first entry flow. - Script detail view with an
empty usage-history state.

Gate: - Script and variation relationships are correct. - Blank text is
rejected. - Editing a script does not overwrite variation records
accidentally. - Search and filtering work. - Reloading preserves
records.

### Phase 3 --- Fan directory

Deliver: - Fan list/search/create/edit/archive. - Fan detail view. -
Duplicate-name warning or confirmation when appropriate, without
automatic merging. - Empty and archived states.

Gate: - Fan records persist. - Search is case-insensitive and trims
input. - Archiving a fan does not remove existing records or history.

### Phase 4 --- Usage recording and two-way history

Deliver: - Usage recording dialog/panel. - Original, edited, and custom
message paths. - Text snapshots and stable references. - Script usage
history with fan search. - Fan usage history with script/variation
details. - Navigation between related script and fan records. - History
filtering and useful empty states.

Gate: - A script can show all fans associated with its events. - A fan
can show all script/variation events associated with them. - Editing the
source script or variation does not alter previous snapshots. - Copying
never logs usage. - Cancelling never logs usage. - Failed writes show an
error and do not show success. - Archived records remain resolvable from
history.

### Phase 5 --- Sales flows

Deliver: - Flow list and editor. - Add, reorder, and remove steps. -
Steps reference existing scripts/variations. - Archived/unavailable
reference handling.

Gate: - Flow steps do not duplicate script text in storage. - Reordering
is stable. - Editing a source script is reflected in current flow
display but not in historical usage snapshots.

### Phase 6 --- Hardening and release readiness

Deliver: - Consistent loading, empty, error, and confirmation states. -
Accessibility and keyboard review. - Responsive desktop-window review. -
Relationship and persistence tests. - Performance review with realistic
data volume. - Removal of dead code and unnecessary dependencies. -
Verified README commands.

Gate: - All acceptance criteria in Section 11 pass. - `typecheck`,
`lint`, test suite, and production build all pass. - No known data-loss
or history-integrity defect remains. - Final report clearly lists
implemented scope, checks run, and any limitations.

PWA implementation was explicitly requested later as a separate task
and is documented in the README; this plan remains the pre-PWA baseline.

---

## 11. Test Plan and Acceptance Criteria

Test business rules at the service/database level and user interactions
at the component level. Avoid tests that only assert internal
implementation details.

### Essential end-to-end workflow

1.  Create a script with at least three variations.
2.  Create Fan A and Fan B.
3.  Record two different variations for Fan A and one variation for Fan
    B.
4.  Open the script's usage history and verify the correct fans and
    events appear.
5.  Search for Fan A within that script's history and open Fan A's
    record.
6.  Verify Fan A's history lists the correct script, variations, usage
    types, timestamps, and exact snapshots.
7.  Edit the source script and a variation.
8.  Verify old usage events still show their original snapshots.
9.  Record an edited message and verify the final edited text is stored.
10. Record a custom message with no associated script.
11. Copy a script and verify no usage event is created.
12. Cancel a usage dialog and verify no event is created.
13. Archive a script, variation, and fan that have history; verify all
    prior history remains readable.
14. Reload the app and verify records persist.

### Additional tests

- Empty and whitespace-only script/variation/fan names are rejected as
  applicable.
- Category names cannot be duplicated after normalization.
- A variation cannot be linked to a different script.
- A usage event cannot reference a nonexistent fan.
- Invalid relationship combinations are rejected before persistence.
- Search handles case differences and surrounding whitespace.
- Duplicate fan names trigger an appropriate warning without automatic
  merge.
- History sorts newest first and preserves distinct repeated events.
- Deleting a usage event does not delete related entities.
- A failed transaction does not create a partially valid event.
- A save failure does not clear the form or show a success toast.
- Dialog keyboard/focus behavior is usable.
- Icon-only buttons have accessible names.
- Archived flow references are shown clearly.
- No remote service receives local content.
- Production build contains no development-only debug output or
  placeholder features.

### Required definition of done

The application is done only when: - All in-scope features for the
implemented release phase work. - Data relationships and snapshots are
accurate. - The two-way script/fan history workflow passes. - UI
elements follow the same design system. - The app persists data across
reloads in the same browser origin/profile. - Type checks, lint, tests,
and production build pass. - Known limitations are documented honestly.

---

## 12. Instructions for OpenCode

Treat this document as the product and implementation source of truth
for a new, empty folder.

1.  **Do not scan or search for an existing application or repository.**
    The project begins in an empty folder. Confirm the current folder is
    the project root and create the application there.
2.  Before writing feature code, establish the stack, structure, data
    contracts, design tokens, and Phase 1 foundation.
3.  Implement one phase at a time. At each phase gate, run the relevant
    checks, fix failures, and report the result before continuing.
4.  Do not ask for approval for routine implementation choices already
    specified here. Make conservative decisions consistent with this
    plan.
5.  If a real technical conflict requires deviating from the plan,
    choose the smallest sound solution and explain the deviation.
6.  Do not add unrequested features, backend services, backups, AI
    response generation, integrations, or dependencies. PWA support was
    added later by explicit request.
7.  Do not create huge files, one-off styling conventions, duplicated
    data logic, unnecessary abstractions, or root-level clutter.
8.  Keep the UI minimalist, desktop-first, consistent, and focused on
    frequent script/history workflows.
9.  Prioritize the two-way usage history and historical text integrity
    over optional sales-flow polish.
10. Do not claim a feature or test is complete unless it was actually
    implemented or executed.
11. At the end, provide a concise report containing:
    - Features completed.
    - Important architecture decisions.
    - Commands actually run and their results.
    - Known limitations or deferred items.
    - How to run the app locally.

---

## 13. Official Technical References

Use official documentation to resolve implementation details. Do not add
a dependency merely because it appears in a reference.

- React: https://react.dev/
- TypeScript: https://www.typescriptlang.org/docs/
- Vite: https://vite.dev/guide/
- React Router: https://reactrouter.com/
- Dexie: https://dexie.org/docs/Dexie.js
- Dexie schema and migrations:
  https://dexie.org/docs/Tutorial/Understanding-the-basics
- Dexie best practices: https://dexie.org/docs/Tutorial/Best-Practices
- Zod: https://zod.dev/
- Vitest: https://vitest.dev/guide/
- React Testing Library:
  https://testing-library.com/docs/react-testing-library/intro/
- Lucide: https://lucide.dev/guide/packages/lucide-react

The references are supporting resources. This plan remains the scope
authority.
