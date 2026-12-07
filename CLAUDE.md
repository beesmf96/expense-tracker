# CLAUDE.md — MyLedger

## Running the app

```bash
npm run dev     # Vite dev server (http://localhost:5173)
npm run build   # tsc --noEmit + production build → dist/
npm run typecheck # tsc --noEmit
```

Open in a browser after `npm run dev`. No backend, no auth, no env vars.

## Stack

| Layer | Tool |
|---|---|
| Framework | Preact 10 + JSX |
| State | @preact/signals (signals + computed) |
| Database | Dexie 4 (IndexedDB wrapper) |
| Build | Vite 8 + @preact/preset-vite |
| Language | TypeScript 6, strict mode |
| Styles | Plain CSS, 4 files split by concern |

## Folder structure

```
src/
  App.tsx              # Root: all pages + modals always mounted, shown via .page.active
  main.tsx             # Entry: loadAll() then render(<App />, document.body)
  types/index.ts       # All shared types — Freq, Lang, PageId, ModalId, Transaction, Category, etc.
  types/fs-access.d.ts # Ambient File System Access API types (FileSystemHandle permission methods; showDirectoryPicker kept optional — narrow at the call site)
  data/
    cats.ts            # COLORS, EMOJI_GROUPS, FREQS — readonly exported arrays
    i18n.ts            # S object (en/zh strings), t(), mfmt(), catLabel(), freqLabel() — label helpers that read the lang signal
  db/
    db.ts              # Dexie class — three tables: txs, cats (keyed by id), settings (keyed by key). settings stores arbitrary {key,value:unknown} rows for non-tx persisted state that can't go in localStorage (e.g. the auto-backup FileSystemDirectoryHandle). Bump version(N) when adding a table.
    queries.ts         # All DB writes; txs/cats writes end with loadAll(). settings writes update their own signals directly — do NOT call loadAll() on a settings write. restoreBackup({txs, userCats}) bulk-replaces both tables (used by import) and ends with loadAll().
  state/
    store.ts           # All signals + computed; openM()/closeM() helpers
    recurring.ts       # Pure functions: genRecurring(), monthTxs(), monthTotal(), countOccurrences(), isTemplateCompleted()
  lib/
    catHelpers.ts      # allCats() wrapper over allCatsList
    dateHelpers.ts     # today() — signal-free date helpers (no lang/signal reads)
    exportHelpers.ts   # CSV export, JSON backup, writeAutoBackup
    importHelpers.ts   # loadBackupFile — validates parsed JSON field-by-field then calls restoreBackup. EVERY field on Transaction/Category must have a matching runtime guard here; the JSON.parse cast proves nothing at runtime.
    lockHelpers.ts     # PIN hashing, setup and verification; idle/visibility auto-lock watcher
    txHelpers.ts       # confirmDeleteTx() — opens confirm modal then delTx
  components/          # Reusable UI: BottomNav, FAB, CatGrid, EmojiGrid, EmojiPicker, FreqGrid, ProgressBar, FormField, ModalActions, EmptyState, LockScreen, MonthNav, QuickAddBar, Toast
  pages/               # Home, Transactions, Recurring, Search, Settings, ManageCats
  modals/              # Modal (base), ExpenseModal, RecurringModal, DetailModal, ConfirmModal, NewCatModal, EditCatModal, ReclassifyModal, CatBreakdownModal, PinSetupModal, useTransactionForm.ts (shared hook: amount/date/note signals + editTx sync + parseAmount/reset for ExpenseModal & RecurringModal), ModalFormFields.tsx (AmountField/NoteField — leaf fields taking a Signal<string> prop)
  styles/
    global.css         # CSS vars (:root), reset, body background
    layout.css         # Pages, bottom nav, FAB, overlay/modal
    components.css     # Row items, cards, settings rows, badges
    forms.css          # Inputs, buttons, field labels
```

## Architecture patterns

### Signals-first state
All global state lives in `src/state/store.ts` as `signal<T>()` or `computed()`.
Local form state inside modals uses `useSignal()` (hook form, not imported from store).
No useState, no Context, no reducers.

### Write → loadAll() → re-render
Every `txs`/`cats` mutation calls `loadAll()` at the end, which updates `txs` and `userCats` signals and fires `triggerAutoBackup()` as a fire-and-forget side effect. Writes to the `settings` table update their own signals directly — they must NOT call `loadAll()` (nothing to reload, would trigger a spurious backup).

```ts
// Pattern used everywhere in queries.ts:
export const putTx = (tx: Transaction) => db.txs.put(tx).then(loadAll)
```

### Auto-backup (File System Access API)
Feature-gated on `'showDirectoryPicker' in window` (Chrome/Edge only). A user-picked `FileSystemDirectoryHandle` is persisted in the `settings` Dexie table (key `'autoBackupHandle'`) — handles survive reload but cannot be stored in localStorage. `initAutoBackup()` runs once in `main.tsx` after `loadAll()` to rehydrate the handle into the module-level `_autoHandle` cache in `queries.ts` and re-check permission. `loadAll()` fires `triggerAutoBackup()` after every txs/cats reload, writing a dated JSON backup (`myledger-backup-YYYY-MM-DD.json`) if permission is granted. Two signals back the UI: `autoBackupFolderName` (string|null) and `needsBackupPermission` (boolean — set true when the persisted handle's permission has lapsed; re-grant requires a user gesture via `grantAutoBackupPermission()`, since `requestPermission` cannot be called from `loadAll()`).

### App lock (PIN)
`lockHelpers.ts` holds `hashPin`/`verifyPin`/`setupPin`/`clearPin` (SHA-256 via `crypto.subtle`) and `initLockWatcher()` (idle + visibility-change auto-lock, called once in `main.tsx`). Persisted to localStorage: `pinEnabled` and `pinHash` (the SHA-256 hex). In-memory only (reset on reload, by design): `isLocked`, `pinFailCount`, `pinLockedUntil`. `<LockScreen />` is a fixed-overlay **component** mounted in `App.tsx` (not a page/`PageId`) — returns null unless `isLocked && pinEnabled`. `PinSetupModal` (`ModalId 'pin-setup'`) drives set/change/disable via `modalCtx.pinSetupMode`. Failed-attempt cooldowns: 3 fails → 30s, 5 fails → 5min, via `pinLockedUntil`.

### All pages always rendered
All six pages are mounted in `App.tsx` simultaneously. Visibility is controlled only by the `.page.active` CSS class based on `activePage` signal. This avoids unmount/remount state loss.

### Modal system
`openModal` signal holds `ModalId | null`. `Modal.tsx` renders its children inside an overlay; if `openModal.value !== id`, the overlay is hidden via CSS. `openM(id, ctx)` sets both signals; `closeM()` clears both. Modals that lead with a large category header (`DetailModal`, `CatBreakdownModal`) use the shared `<div class="row-item modal-head">` block — `.modal-head` (in `components.css`) enlarges the icon/title and drops the row border; reuse it rather than inlining the sizing.

`ExpenseModal` and `RecurringModal` share their `amount`/`date`/`note` form signals and the `editTx`-sync `useEffect` via the `useTransactionForm` hook; the amount and note inputs are extracted as `AmountField`/`NoteField` in `ModalFormFields.tsx`, which take the form signal directly as a `Signal<string>` prop.

### Recurring transactions
Templates are stored once in IndexedDB with `freq !== 'none'`. `genRecurring()` synthesizes read-only `Transaction` objects at render time for the current view month. They are never written to the DB. Generated IDs: `{templateId}_{YYYY-MM}`. `isGenerated: true` marks them as virtual.

### Category system
The app is **blank-slate**: a fresh user has zero categories. There are no built-in categories merged into `allCatsList`.
- `userCats` signal = the user's categories, loaded from Dexie `cats` table.
- `allCatsList` computed === `userCats.value` (a direct pass-through — no built-in categories are merged in).
- Do not assume any category id (`bills_sub`, `groceries`, …) exists at runtime unless `userCats` was populated (e.g. by the user or by a test seeding `userCats.value`).
- `getCat(id)` falls back to `{ id, en: id, zh: id, emoji: '📦' }` for unknown ids — logic that depends on a real label or emoji must ensure the category exists first.
- Colors assigned by array-index position in `allCatsList` via `catColor` in `store.ts`.

### i18n
`t(key)` reads `S[lang.value][key]`. `catLabel(cat)` reads `cat[lang]` with fallbacks. `lang` is a signal. `mfmt(y, m)` formats month/year per locale. All strings in `src/data/i18n.ts` — no external i18n library.

### Shared month view (viewY / viewM)
`viewY` / `viewM` are global signals in `store.ts` — Home and Transactions both read them, so the selected month is shared: paging on one tab changes the other. Each page derives its list with `monthTxs(txs.value, viewY.value, viewM.value)`. The month picker UI lives in `src/components/MonthNav.tsx` — a self-contained component that reads `viewY`/`viewM` and owns the `changeMonth` logic.

### Theme
`theme` signal (`'dark' | 'light'`, in `store.ts`) is persisted to `localStorage['theme']` and mirrored to `document.documentElement[data-theme]` via an `effect()`. A pre-effect `setAttribute` at module load prevents a flash of the wrong theme. Light-mode token values live under `[data-theme="light"]` in `global.css`, overriding the `:root` (dark) defaults. `store.ts` holds every `effect()` in the codebase.

## TypeScript conventions

- `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`
- All shared types in `src/types/index.ts` — prefer literal union types over enums
- `import type { ... }` for type-only imports
- Props interfaces declared inline in each file, not exported
- Preact's `ComponentChildren` for children prop; `JSX.Element` for return type of icon components

## CSS conventions

- All design tokens as CSS variables on `:root` in `global.css` (dark = default). Light theme overrides the same variable names under `[data-theme="light"]` — never add a light-mode color anywhere else.
- No CSS Modules, no Tailwind, no utility classes
- Class names: kebab-case, BEM-adjacent but not strict
- Inline `style` only for dynamic values derived from signals/data (e.g., `color`, `background`)
- CSS is written in dense single-line form per rule — match this style when editing

## Coding style

- No comments — names carry meaning
- Arrow functions for event handlers, always inline in JSX
- Template literals for conditional class strings: `` class={`row-item${onClick ? ' clickable' : ''}`} ``
- `async/await` for multi-step DB operations; one-line writes in `queries.ts` chain `.then(loadAll)`
- Pure functions in `state/recurring.ts` — no side effects, no signal reads

## Tests

Vitest 5 is configured (`vite.config.ts` `test` block, `@testing-library/preact` + `happy-dom` 21). The `test` block sets `execArgv: ['--no-webstorage']`: on Node 22+ the built-in `localStorage` global otherwise shadows happy-dom's and every test file fails at import — keep it. `npx tsc --noEmit` (`npm run typecheck`) reports 0 errors and must stay there: `npm run build` runs `tsc --noEmit && vite build`, so type errors fail the build. Scripts: `npm test` (watch) and `npm run test:coverage` (v8 provider, config in the `test.coverage` block; output `coverage/` is gitignored). Place test files next to the source they cover (`*.test.ts` / `*.test.tsx`).

The suite is broad (~85% statements): pure functions, all `db/queries.ts` writes, every modal, all pages, and the components. Patterns to follow:
- Use the factories + reset helper in `src/test-utils/setup.ts` (`makeTx`, `makeCat`, `setupStoreTest`). Remember the app is blank-slate, so tests must seed `userCats.value` for any category label to resolve.
- Signals are real and module-global — reset the ones a test touches in `beforeEach` to avoid bleed.
- To assert navigation, mock only `openM`/`showToast` via `vi.mock('../state/store', importOriginal => ({ ...actual, openM: vi.fn() }))` and keep the rest of the signals real.
- DB tests import `'fake-indexeddb/auto'` first, then clear the Dexie tables in `beforeEach`. Note `fake-indexeddb` enforces structured-clone, so a mock `FileSystemDirectoryHandle` with function methods cannot be stored in the `settings` table.
- i18n strings with emoji prefixes or embedded `\n` (e.g. `noRecords`) won't match `getByText` exactly — use a regex/substring.

Intentionally NOT unit-tested (real-browser only, no Playwright): File System Access auto-backup paths (`writeAutoBackup` granted-permission writes, handle rehydrate in `initAutoBackup`/`grantAutoBackupPermission`, `pickFolder`/`grantAccess` in Settings — all gated on `showDirectoryPicker`), the `LockScreen` countdown interval, and `main.tsx` bootstrap.

## Pipeline
When asked to "run the pipeline for plan X" (or to implement a plan), invoke the **`/pipeline X`**
command — defined in `.claude/commands/pipeline.md`. It orchestrates a dynamic, verdict-gated flow:

- **Worktree-isolated** run on branch `feature/{plan-name}`.
- **Build → parallel review → auto-fix loop → meta → land.** Each phase is a spawned `Agent` call
  (never inline), so reviewer verdicts come back as structured results.
- tester/linter run in parallel as background agents; any `fail` feeds the findings
  back into a fresh coder agent (cap: 3 rounds). The land phase (commit → push → PR → frontmatter)
  is unreachable until all reviewers are green. reflector is advisory and runs once, outside the loop.

The reviewers emit a machine-readable verdict line (`VERDICT: pass|fail`) that the orchestrator
parses to gate progression.

## Refactor check
`/refactor-check` (`.claude/commands/refactor-check.md`) runs `npx fallow` (dead-code + dupes +
health) to surface refactoring targets, unused exports/files, and duplication. It is **standalone
and advisory** — run it occasionally for cleanup, not on every pipeline run; it never gates a commit.

## Security model

### Threat model & trust boundary
- **No backend = the client is the entire trust boundary.** Everything in IndexedDB and localStorage is fully readable and writable by anyone with DevTools access. Treat all persisted state as attacker-controllable.
- The PIN lock is a **soft, single-device deterrent**, NOT data encryption. IndexedDB content is stored in plaintext and readable via DevTools regardless of lock state. Do not describe or treat the PIN as protecting data at rest.
- No secrets, tokens, or API keys may ever be committed to source or stored client-side (there is no backend to hold them anyway — keep it that way).

### XSS is the primary risk
Because all financial data renders from IndexedDB/user input, an XSS hole exposes the entire DB.
- **Never** use `innerHTML`, `dangerouslySetInnerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, or `new Function` with any value that originates from a transaction note, category label, imported JSON, or URL param.
- Preact escapes JSX text by default — keep all user data (notes, category names, amounts) flowing through JSX children, never through `dangerouslySetInnerHTML`.
- Category emoji/labels and transaction notes are user-controlled free text — treat them as untrusted at every render site.

### Import is the main untrusted-input gate
`importHelpers.ts > loadBackupFile` is the one place external data enters the app. It is security-critical:
- EVERY field on `Transaction`/`Category` must have a runtime guard (already noted in the lib section — this is a *security* requirement, not just correctness). The `JSON.parse` cast proves nothing.
- Validate types, lengths, and value ranges (e.g. amount is a finite number, dates parse, ids are strings of bounded length). Reject — don't coerce — malformed records.
- Guard against prototype-pollution keys (`__proto__`, `constructor`, `prototype`) in any parsed object before merging.
- `restoreBackup` bulk-replaces both tables — a malformed import must fail atomically before any write, never half-apply.

### PIN lock limitations (document honestly)
- SHA-256 of the PIN is stored in `localStorage['pinHash']`. A short numeric PIN is trivially brute-forced offline by anyone with localStorage access — the hash provides obfuscation, not real protection. (A slow KDF like PBKDF2 with many iterations would raise the cost; plain SHA-256 does not.)
- Fail-count/cooldown state is in-memory only and resets on reload, so the lockout is bypassable by reloading the page. This is acceptable only because the lock is a UX deterrent, not a security control — keep that framing explicit and never market it as securing the data.

### Dependency & supply chain
- Run `npm audit` as part of review; pin/lock dependency versions.
- Vite dev server (`localhost:5173`) must never be exposed on a public/`0.0.0.0` interface.

### What is intentionally NOT protected
- Data-at-rest encryption (would require a user-derived key; out of scope unless added deliberately).
- Multi-user / server-side authorization (no server exists).
- Protection against a compromised local machine or malicious browser extension (out of scope — the client owns the data).
